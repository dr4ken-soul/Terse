export type NandGate = { op: 0; a: number; b: number };
export type LatchGate = { op: 1; d: number };
export type RefGate = { op: 2; circuits: string; id: bigint; arg: number };
export type Gate = NandGate | LatchGate | RefGate;

export class NetlistParseError extends Error {
  readonly code: 'BAD_HEX' | 'EMPTY' | 'TRUNCATED' | 'INVALID_OPCODE';
  readonly offset: number;

  constructor(
    code: 'BAD_HEX' | 'EMPTY' | 'TRUNCATED' | 'INVALID_OPCODE',
    offset: number,
    message: string
  ) {
    super(message);
    this.name = 'NetlistParseError';
    this.code = code;
    this.offset = offset;
  }
}

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.startsWith('0x') || hex.startsWith('0X') ? hex.slice(2) : hex;
  if (clean.length === 0) return new Uint8Array(0);
  if (clean.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(clean)) {
    throw new NetlistParseError('BAD_HEX', 0, 'Invalid hexadecimal netlist payload.');
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function bytesToHex(bytes: Uint8Array): `0x${string}` {
  let s = '0x';
  for (let i = 0; i < bytes.length; i++) {
    s += bytes[i].toString(16).padStart(2, '0');
  }
  return s as `0x${string}`;
}

/**
 * Strip ABI-encoded `bytes` header: offset(32) | length(32) | data(pad 32).
 * Direct port of `reference/lib.py:dec_bytes`.
 */
export function decBytes(hexstr: string): Uint8Array {
  const h = hexstr.startsWith('0x') || hexstr.startsWith('0X') ? hexstr.slice(2) : hexstr;
  if (h.length < 128 || !/^[0-9a-fA-F]+$/.test(h)) {
    throw new NetlistParseError('BAD_HEX', 0, 'Malformed ABI bytes response.');
  }
  const off = parseInt(h.slice(0, 64), 16) * 2;
  if (off + 64 > h.length) {
    throw new NetlistParseError('TRUNCATED', off / 2, 'ABI bytes offset out of bounds.');
  }
  const ln = parseInt(h.slice(off, off + 64), 16) * 2;
  if (off + 64 + ln > h.length) {
    throw new NetlistParseError('TRUNCATED', (off + 64) / 2, 'ABI bytes length out of bounds.');
  }
  return hexToBytes(h.slice(off + 64, off + 64 + ln));
}

/**
 * Parse raw TAP-02 netlist bytes.
 * Direct port of `reference/tap02.py:parse`.
 */
export function parseNetlist(blob: Uint8Array): Gate[] {
  if (blob.length === 0) {
    throw new NetlistParseError('EMPTY', 0, 'Netlist is empty (0 bytes).');
  }
  const gates: Gate[] = [];
  const n = blob.length;
  let i = 0;
  while (i < n) {
    const op = blob[i];
    if (op === 0) {
      if (i + 7 > n) {
        throw new NetlistParseError('TRUNCATED', i, `Truncated NAND record at byte ${i}.`);
      }
      const a = (blob[i + 1] << 16) | (blob[i + 2] << 8) | blob[i + 3];
      const b = (blob[i + 4] << 16) | (blob[i + 5] << 8) | blob[i + 6];
      gates.push({ op: 0, a, b });
      i += 7;
    } else if (op === 1) {
      if (i + 4 > n) {
        throw new NetlistParseError('TRUNCATED', i, `Truncated LATCH record at byte ${i}.`);
      }
      const d = (blob[i + 1] << 16) | (blob[i + 2] << 8) | blob[i + 3];
      gates.push({ op: 1, d });
      i += 4;
    } else if (op === 2) {
      if (i + 31 > n) {
        throw new NetlistParseError('TRUNCATED', i, `Truncated REF record at byte ${i}.`);
      }
      let circuits = '';
      for (let k = 1; k <= 20; k++) {
        circuits += blob[i + k].toString(16).padStart(2, '0');
      }
      let id = 0n;
      for (let k = 21; k <= 28; k++) {
        id = (id << 8n) | BigInt(blob[i + k]);
      }
      const arg = (blob[i + 29] << 8) | blob[i + 30];
      gates.push({ op: 2, circuits, id, arg });
      i += 31;
    } else {
      throw new NetlistParseError(
        'INVALID_OPCODE',
        i,
        `Unknown TAP-02 opcode 0x${op.toString(16).padStart(2, '0')} at byte ${i}.`
      );
    }
  }
  return gates;
}

/**
 * Encode TAP-02 gates back to exact bytes. Round-trips byte-identically.
 */
export function encodeNetlist(gates: Gate[]): Uint8Array {
  let total = 0;
  for (const g of gates) {
    total += g.op === 0 ? 7 : g.op === 1 ? 4 : 31;
  }
  const out = new Uint8Array(total);
  let i = 0;
  for (const g of gates) {
    if (g.op === 0) {
      out[i] = 0;
      out[i + 1] = (g.a >>> 16) & 0xff;
      out[i + 2] = (g.a >>> 8) & 0xff;
      out[i + 3] = g.a & 0xff;
      out[i + 4] = (g.b >>> 16) & 0xff;
      out[i + 5] = (g.b >>> 8) & 0xff;
      out[i + 6] = g.b & 0xff;
      i += 7;
    } else if (g.op === 1) {
      out[i] = 1;
      out[i + 1] = (g.d >>> 16) & 0xff;
      out[i + 2] = (g.d >>> 8) & 0xff;
      out[i + 3] = g.d & 0xff;
      i += 4;
    } else {
      out[i] = 2;
      const circ = g.circuits.startsWith('0x') ? g.circuits.slice(2) : g.circuits;
      for (let k = 0; k < 20; k++) {
        out[i + 1 + k] = parseInt(circ.slice(k * 2, k * 2 + 2), 16);
      }
      let id = g.id;
      for (let k = 7; k >= 0; k--) {
        out[i + 21 + k] = Number(id & 0xffn);
        id >>= 8n;
      }
      out[i + 29] = (g.arg >>> 8) & 0xff;
      out[i + 30] = g.arg & 0xff;
      i += 31;
    }
  }
  return out;
}

/**
 * Bit-parallel simulation across arbitrary input rows using BigInt bitmasks.
 * Supports nIn > 32 without 32-bit shift wrapping.
 * Returns array of `nOut` BigInts where bit `r` is output `o` on `rows[r]`, or `null` if invalid/sequential.
 */
export function simRows(
  gates: Gate[],
  nIn: number,
  nOut: number,
  rows: bigint[]
): bigint[] | null {
  const K = rows.length;
  if (K === 0 || nOut <= 0) return null;
  const mask = (1n << BigInt(K)) - 1n;

  // Wire table indexed numerically for speed
  const totalWires = 2 + nIn + gates.length;
  const wires = new Array<bigint>(totalWires);
  const defined = new Uint8Array(totalWires);

  wires[0] = 0n;
  defined[0] = 1;
  wires[1] = mask;
  defined[1] = 1;

  for (let j = 0; j < nIn; j++) {
    let pat = 0n;
    const shift = BigInt(j);
    for (let i = 0; i < K; i++) {
      if ((rows[i] >> shift) & 1n) {
        pat |= 1n << BigInt(i);
      }
    }
    wires[2 + j] = pat;
    defined[2 + j] = 1;
  }

  let idx = 0;
  for (const g of gates) {
    if (g.op !== 0) return null;
    if (g.a >= totalWires || g.b >= totalWires || !defined[g.a] || !defined[g.b]) {
      return null;
    }
    const outWire = 2 + nIn + idx;
    wires[outWire] = (~(wires[g.a] & wires[g.b])) & mask;
    defined[outWire] = 1;
    idx++;
  }

  if (idx < nOut) return null;
  const outs: bigint[] = new Array(nOut);
  for (let i = 0; i < nOut; i++) {
    const wIdx = 2 + nIn + idx - nOut + i;
    if (!defined[wIdx]) return null;
    outs[i] = wires[wIdx];
  }
  return outs;
}

/**
 * Pack an input integer `row` into LSB-first bytes for `eval(uint256,bytes)`.
 */
export function packBitsLsbFirst(value: bigint, bitCount: number): `0x${string}` {
  const byteLen = Math.max(1, Math.ceil(bitCount / 8));
  const buf = new Uint8Array(byteLen);
  let v = value;
  for (let b = 0; b < byteLen; b++) {
    buf[b] = Number(v & 0xffn);
    v >>= 8n;
  }
  return bytesToHex(buf);
}

/**
 * Unpack LSB-first bytes returned from `eval(uint256,bytes)` into a BigInt.
 */
export function unpackBitsLsbFirst(bytes: Uint8Array, bitCount: number): bigint {
  let res = 0n;
  for (let b = 0; b < bytes.length; b++) {
    res |= BigInt(bytes[b]) << BigInt(b * 8);
  }
  const mask = (1n << BigInt(bitCount)) - 1n;
  return res & mask;
}

/**
 * Deterministic PRNG (Mulberry32) used for classification/sampling.
 */
export function createRng(seed = 5): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomBigIntBelow(limit: bigint, rng: () => number): bigint {
  if (limit <= 1n) return 0n;
  const bits = limit.toString(2).length;
  const chunks = Math.ceil(bits / 30);
  // Rejection sample to stay uniform below `limit`
  for (let attempt = 0; attempt < 32; attempt++) {
    let val = 0n;
    for (let c = 0; c < chunks; c++) {
      val = (val << 30n) | BigInt(Math.floor(rng() * (1 << 30)));
    }
    const mask = (1n << BigInt(bits)) - 1n;
    val &= mask;
    if (val < limit) return val;
  }
  return 0n;
}

/**
 * Semantic classification of a TAP-02 netlist.
 * Direct port of `reference/analyze3.py:classify`.
 */
export function classifyNetlist(
  gates: Gate[],
  nIn: number,
  nOut: number,
  nState = 0
): string {
  if (nState > 0) return 'sequential';
  if (gates.some((g) => g.op === 1)) return 'sequential';
  if (gates.some((g) => g.op === 2)) return 'has_ref';

  const N = 1n << BigInt(nIn);
  const rng = createRng(5);
  let rows: bigint[];
  if (nIn <= 13) {
    const count = Number(N);
    rows = new Array(count);
    for (let i = 0; i < count; i++) rows[i] = BigInt(i);
  } else {
    const rowSet = new Set<bigint>([0n, N - 1n]);
    for (let i = 0; i < 3000; i++) {
      rowSet.add(randomBigIntBelow(N, rng));
    }
    rows = Array.from(rowSet).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  }

  const outs = simRows(gates, nIn, nOut, rows);
  if (outs === null) return 'sim_fail';

  const K = rows.length;
  const val = (i: number, idx: number): number => Number((outs[i] >> BigInt(idx)) & 1n);
  const outInt = (idx: number): bigint => {
    let sum = 0n;
    for (let i = 0; i < nOut; i++) {
      if ((outs[i] >> BigInt(idx)) & 1n) sum |= 1n << BigInt(i);
    }
    return sum;
  };
  const inInt = (idx: number, width: number, off: number): bigint => {
    const r = rows[idx];
    const mask = (1n << BigInt(width)) - 1n;
    return (r >> BigInt(off)) & mask;
  };

  // Global constants
  const firstOut = outInt(0);
  let allConst = true;
  for (let idx = 1; idx < K; idx++) {
    if (outInt(idx) !== firstOut) {
      allConst = false;
      break;
    }
  }
  if (allConst) return 'const';

  // Adder with optional carry-in
  for (const cin of [0, 1]) {
    const k = Math.floor((nIn - cin) / 2);
    if (k < 1 || 2 * k + cin !== nIn) continue;
    if (nOut !== k && nOut !== k + 1) continue;
    for (const order of ['halves', 'interleave'] as const) {
      let ok = true;
      const limit = Math.min(K, 600);
      for (let idx = 0; idx < limit; idx++) {
        const r = rows[idx];
        let A = 0n;
        let B = 0n;
        if (order === 'halves') {
          const kMask = (1n << BigInt(k)) - 1n;
          A = r & kMask;
          B = (r >> BigInt(k)) & kMask;
        } else {
          for (let j = 0; j < k; j++) {
            if ((r >> BigInt(2 * j)) & 1n) A |= 1n << BigInt(j);
            if ((r >> BigInt(2 * j + 1)) & 1n) B |= 1n << BigInt(j);
          }
        }
        const ci = cin ? (r >> BigInt(2 * k)) & 1n : 0n;
        if (outInt(idx) !== A + B + ci) {
          ok = false;
          break;
        }
      }
      if (ok) return `ADDER_${k}bit${cin ? '_cin' : ''}`;
    }
  }

  // Comparator 2-output
  if (nOut >= 2 && nIn % 2 === 0) {
    const k = nIn / 2;
    const limit = Math.min(K, 800);
    for (const [nm, pred] of [
      ['LT_EQ', (A: bigint, B: bigint) => [A < B ? 1 : 0, A === B ? 1 : 0]],
      ['GT_EQ', (A: bigint, B: bigint) => [A > B ? 1 : 0, A === B ? 1 : 0]],
    ] as const) {
      let ok = true;
      for (let idx = 0; idx < limit; idx++) {
        const [e0, e1] = pred(inInt(idx, k, 0), inInt(idx, k, k));
        if (val(0, idx) !== e0 || val(1, idx) !== e1) {
          ok = false;
          break;
        }
      }
      if (ok) return `CMP2_${nm}`;
    }
  }

  // Single output
  if (nOut === 1) {
    if (nIn === 0) return 'const';
    const f = (idx: number) => val(0, idx);
    const bits: number[][] = new Array(K);
    for (let idx = 0; idx < K; idx++) {
      const rowBits = new Array<number>(nIn);
      const r = rows[idx];
      for (let j = 0; j < nIn; j++) {
        rowBits[j] = Number((r >> BigInt(j)) & 1n);
      }
      bits[idx] = rowBits;
    }

    const checks: [string, (b: number[]) => number][] = [
      ['AND_all', (b) => (b.every((x) => x === 1) ? 1 : 0)],
      ['OR_all', (b) => (b.some((x) => x === 1) ? 1 : 0)],
      ['NAND_all', (b) => (b.every((x) => x === 1) ? 0 : 1)],
      ['NOR_all', (b) => (b.some((x) => x === 1) ? 0 : 1)],
      ['XOR_all', (b) => b.reduce((a, x) => a + x, 0) % 2],
      ['XNOR_all', (b) => 1 - (b.reduce((a, x) => a + x, 0) % 2)],
    ];
    if (nIn % 2 === 1) {
      checks.push(['MAJORITY', (b) => (b.reduce((a, x) => a + x, 0) * 2 > b.length ? 1 : 0)]);
    }
    for (const [nm, fn] of checks) {
      let ok = true;
      for (let i = 0; i < K; i++) {
        if (f(i) !== fn(bits[i])) {
          ok = false;
          break;
        }
      }
      if (ok) return nm;
    }

    for (let j = 0; j < nIn; j++) {
      let isId = true;
      let isInv = true;
      for (let i = 0; i < K; i++) {
        if (f(i) !== bits[i][j]) isId = false;
        if (f(i) !== 1 - bits[i][j]) isInv = false;
        if (!isId && !isInv) break;
      }
      if (isId) return `INPUT${j}`;
      if (isInv) return `NOT_INPUT${j}`;
    }

    // Affine over GF(2)
    const rowIndexMap = new Map<bigint, number>();
    for (let i = 0; i < K; i++) rowIndexMap.set(rows[i], i);
    const c0 = f(0);
    const cols: number[] = new Array(nIn);
    for (let j = 0; j < nIn; j++) {
      const idx = rowIndexMap.get(1n << BigInt(j)) ?? 0;
      cols[j] = f(idx) ^ c0;
    }
    let isAff = true;
    for (let i = 0; i < K; i++) {
      let v = c0;
      const r = rows[i];
      for (let j = 0; j < nIn; j++) {
        if ((r >> BigInt(j)) & 1n) v ^= cols[j];
      }
      if (f(i) !== v) {
        isAff = false;
        break;
      }
    }
    if (isAff) return 'XOR_linear';

    if (nIn % 2 === 0) {
      const k = nIn / 2;
      const limit = Math.min(K, 800);
      for (const [nm, pred] of [
        ['LT', (A: bigint, B: bigint) => A < B],
        ['GT', (A: bigint, B: bigint) => A > B],
        ['EQ', (A: bigint, B: bigint) => A === B],
      ] as const) {
        let ok = true;
        for (let i = 0; i < limit; i++) {
          if (f(i) !== (pred(inInt(i, k, 0), inInt(i, k, k)) ? 1 : 0)) {
            ok = false;
            break;
          }
        }
        if (ok) return `CMP_${nm}`;
      }
    }

    const pc = new Map<number, Set<number>>();
    for (let i = 0; i < K; i++) {
      const w = bits[i].reduce((a, x) => a + x, 0);
      if (!pc.has(w)) pc.set(w, new Set());
      pc.get(w)!.add(f(i));
    }
    if (Array.from(pc.values()).every((s) => s.size === 1)) return 'THRESHOLD';
    return 'OPAQUE_1out';
  }

  // Structural / avalanche fallback
  const rowIndexMap = new Map<bigint, number>();
  for (let i = 0; i < K; i++) rowIndexMap.set(rows[i], i);
  const flips: number[] = [];
  for (let t = 0; t < 20; t++) {
    const idx = Math.floor(rng() * K);
    const j = Math.floor(rng() * nIn);
    const r2 = rows[idx] ^ (1n << BigInt(j));
    const idx2 = rowIndexMap.get(r2);
    if (idx2 === undefined) continue;
    let d = 0;
    for (let i = 0; i < nOut; i++) {
      if (val(i, idx) !== val(i, idx2)) d++;
    }
    flips.push(d / nOut);
  }
  const av = flips.length > 0 ? flips.reduce((a, b) => a + b, 0) / flips.length : 0;
  const rounded = Math.round(av * 100) / 100;
  return `MULTI_avalanche${rounded === 0 ? '0' : String(rounded)}`;
}

export function formatLabelHuman(label: string): string {
  if (label === 'const') return 'Constant';
  if (label === 'sequential') return 'Sequential (LATCH)';
  if (label === 'has_ref') return 'External circuit reference';
  if (label === 'XOR_all') return 'Parity (XOR)';
  if (label === 'XNOR_all') return 'Even parity (XNOR)';
  if (label === 'AND_all') return 'All-inputs AND';
  if (label === 'OR_all') return 'All-inputs OR';
  if (label === 'NAND_all') return 'All-inputs NAND';
  if (label === 'NOR_all') return 'All-inputs NOR';
  if (label === 'MAJORITY') return 'Majority';
  if (label === 'THRESHOLD') return 'Symmetric threshold';
  if (label === 'XOR_linear') return 'Affine over GF(2)';
  if (label === 'OPAQUE_1out') return 'Opaque 1-output';
  const adderMatch = label.match(/^ADDER_(\d+)bit(_cin)?$/);
  if (adderMatch) {
    return `${adderMatch[1]}-bit adder${adderMatch[2] ? ' + carry-in' : ''}`;
  }
  if (label === 'CMP2_GT_EQ') return 'Comparator (GT, EQ)';
  if (label === 'CMP2_LT_EQ') return 'Comparator (LT, EQ)';
  if (label.startsWith('CMP_')) return `Comparator (${label.slice(4)})`;
  if (label.startsWith('MULTI_avalanche')) {
    const av = label.replace('MULTI_avalanche', '');
    return `Opaque multi-output (avalanche ${av})`;
  }
  return label;
}
