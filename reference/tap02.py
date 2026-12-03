import json
from lib import *

def parse(blob):
    i=0; gates=[]
    n=len(blob)
    while i<n:
        op=blob[i]
        if op==0:
            if i+7>n: return None
            a=int.from_bytes(blob[i+1:i+4],'big'); b=int.from_bytes(blob[i+4:i+7],'big')
            gates.append((0,a,b)); i+=7
        elif op==1:
            if i+4>n: return None
            gates.append((1,int.from_bytes(blob[i+1:i+4],'big'),None)); i+=4
        elif op==2:
            if i+31>n: return None
            gates.append((2,blob[i+1:i+21].hex(),int.from_bytes(blob[i+21:i+29],'big'),int.from_bytes(blob[i+29:i+31],'big'))); i+=31
        else:
            return None
    return gates

def simulate(gates,nIn,nOut,maxIn=20):
    """bit-parallel truth table; returns list of nOut ints (bit r = value on row r) or None"""
    if nIn>maxIn: return None
    N=1<<nIn; mask=(1<<N)-1
    w={0:0,1:mask}
    for j in range(nIn):
        # bit j pattern: value of input j on row r = (r>>j)&1
        pat=0
        block=1<<j
        # build by doubling
        v=0; b=1
        # pattern: blocks of 2^j zeros then 2^j ones
        unit=((1<<block)-1)<<block
        full=0
        for start in range(0,N,2*block):
            full |= unit<<start
        w[2+j]=full & mask
    idx=0
    for g in gates:
        if g[0]==0:
            a,b=g[1],g[2]
            if a not in w or b not in w: return None
            w[2+nIn+idx]= (~(w[a]&w[b])) & mask
        elif g[0]==1:
            return None  # sequential, skip
        else:
            return None  # REF, skip
        idx+=1
    G=idx
    if nOut==0 or G<nOut: return None
    outs=[]
    for i in range(nOut):
        wire=2+nIn+G-nOut+i
        if wire not in w: return None
        outs.append(w[wire])
    return outs

def rowof(vals,r,nOut=1):
    return [(vals[i]>>r)&1 for i in range(nOut)]
