import json,urllib.request,time
from concurrent.futures import ThreadPoolExecutor
from Crypto.Hash import keccak
RPC='https://rpc.xlayer.tech'
def sel(s):
    k=keccak.new(digest_bits=256); k.update(s.encode()); return '0x'+k.hexdigest()[:8]
def rpc(meth,params,tries=4):
    body=json.dumps({"jsonrpc":"2.0","id":1,"method":meth,"params":params}).encode()
    for t in range(tries):
        try:
            req=urllib.request.Request(RPC,body,{'content-type':'application/json'})
            r=json.load(urllib.request.urlopen(req,timeout=30))
            if 'error' in r: return None
            return r.get('result')
        except Exception:
            time.sleep(0.4*(t+1))
    return None
def call(to,data):
    return rpc('eth_call',[{'to':to,'data':data},'latest'])
def word(hexstr,i):
    h=hexstr[2:] if hexstr.startswith('0x') else hexstr
    return int(h[i*64:(i+1)*64],16)
def dec_bytes(hexstr):
    h=hexstr[2:]
    # ABI-encoded bytes: offset, length, data
    off=int(h[0:64],16)*2
    ln=int(h[off:off+64],16)*2
    return bytes.fromhex(h[off+64:off+64+ln])
FAC='0x1f09DAeFA827f02CBb40967cc91b259763760761'
S_CPUS=sel('cpus(uint256)'); S_NEXT=sel('nextId()'); S_INFO='0x084d60f1'; S_NL='0x3fc4be56'
def enc(n): return hex(n)[2:].rjust(64,'0')
