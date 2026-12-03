import { createRng, Gate, simRows } from './tap02';

export const EXHAUSTIVE_BIT_LIMIT = 16; // 2^16 = 65,536 rows
export const SAMPLED_ROW_TARGET = 4096; // 4,096 random + structured vectors above 16 bits

export type RowPlan = {
  rows: bigint[];
  exhaustive: boolean;
  totalSpace: bigint;
};

export type FailingRow = {
  row: number;
  inputBits: string;
  expected: number;
  got: number;
  outputIndex: number;
};

export type EquivalenceCheck = {
  passed: boolean;
  verifiedRows: number;
  totalSpace: string;
  exhaustive: boolean;
  firstFailingRow?: FailingRow;
  /** Preview of output bit strings (LSB-first per sample row, up to 256 bits) */
  expectedSampleBits: string;
  actualSampleBits: string;
  /** Per-bucket pass array (up to 64 ticks for the equivalence bar) */
  ticks: boolean[];
};

function randomBigIntBits(nIn: number, rng: () => number): bigint {
  let val = 0n;
  let remaining = nIn;
  let shift = 0n;
  while (remaining > 0) {
    const take = Math.min(30, remaining);
    const chunk = BigInt(Math.floor(rng() * (1 << take)));
    val |= chunk << shift;
    shift += BigInt(take);
    remaining -= take;
  }
  return val;
}

/**
 * Generates the exact verification row plan according to Gate 7 policy:
 * - nIn <= 16: exhaustive (all 2^nIn rows, up to 65,536)
 * - nIn > 16: 4,096 structured + seeded random vectors, explicitly marked `exhaustive: false`
 */
export function buildVerificationRows(nIn: number, seed = 20261201): RowPlan {
  const totalSpace = 1n << BigInt(nIn);
  if (nIn <= EXHAUSTIVE_BIT_LIMIT) {
    const count = Number(totalSpace);
    const rows = new Array<bigint>(count);
    for (let i = 0; i < count; i++) rows[i] = BigInt(i);
    return { rows, exhaustive: true, totalSpace };
  }

  const allOnes = totalSpace - 1n;
  const rowSet = new Set<bigint>([0n, allOnes]);

  // Structured vectors: one-hot and inverted one-hot per input bit
  for (let j = 0; j < nIn; j++) {
    const bit = 1n << BigInt(j);
    rowSet.add(bit);
    rowSet.add(allOnes ^ bit);
  }

  // Alternating bit vectors (0101... and 1010...)
  let altA = 0n;
  let altB = 0n;
  for (let j = 0; j < nIn; j++) {
    if (j % 2 === 0) altA |= 1n << BigInt(j);
    else altB |= 1n << BigInt(j);
  }
  rowSet.add(altA);
  rowSet.add(altB);

  const rng = createRng(seed);
  while (rowSet.size < SAMPLED_ROW_TARGET) {
    rowSet.add(randomBigIntBits(nIn, rng));
  }

  const rows = Array.from(rowSet).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return { rows, exhaustive: false, totalSpace };
}

export function verifyEquivalence(
  gates: Gate[],
  nIn: number,
  nOut: number,
  expectedOuts: bigint[],
  rows: bigint[],
  exhaustive: boolean
): EquivalenceCheck {
  const K = rows.length;
  const totalSpace = (1n << BigInt(nIn)).toString();
  const actualOuts = simRows(gates, nIn, nOut, rows);

  if (actualOuts === null) {
    return {
      passed: false,
      verifiedRows: K,
      totalSpace,
      exhaustive,
      firstFailingRow: {
        row: 0,
        inputBits: rows[0]?.toString(2).padStart(nIn, '0') ?? '0',
        expected: Number(expectedOuts[0] & 1n),
        got: 0,
        outputIndex: 0,
      },
      expectedSampleBits: formatBitPreview(expectedOuts[0] ?? 0n, Math.min(K, 128)),
      actualSampleBits: '0b' + '0'.repeat(Math.min(K, 128)),
      ticks: new Array(Math.min(48, K)).fill(false),
    };
  }

  let firstFailingRow: FailingRow | undefined;
  const tickCount = Math.min(48, K);
  const ticks = new Array<boolean>(tickCount).fill(true);

  for (let o = 0; o < nOut; o++) {
    const diff = expectedOuts[o] ^ actualOuts[o];
    if (diff !== 0n) {
      // Scan for first failing row and mark failing tick buckets
      for (let idx = 0; idx < K; idx++) {
        if ((diff >> BigInt(idx)) & 1n) {
          const bucket = Math.min(tickCount - 1, Math.floor((idx * tickCount) / K));
          ticks[bucket] = false;
          if (!firstFailingRow || idx < firstFailingRow.row) {
            firstFailingRow = {
              row: idx,
              inputBits: rows[idx].toString(2).padStart(nIn, '0'),
              expected: Number((expectedOuts[o] >> BigInt(idx)) & 1n),
              got: Number((actualOuts[o] >> BigInt(idx)) & 1n),
              outputIndex: o,
            };
          }
        }
      }
    }
  }

  return {
    passed: firstFailingRow === undefined,
    verifiedRows: K,
    totalSpace,
    exhaustive,
    firstFailingRow,
    expectedSampleBits: formatBitPreview(expectedOuts[0], Math.min(K, 128)),
    actualSampleBits: formatBitPreview(actualOuts[0], Math.min(K, 128)),
    ticks,
  };
}

export function formatBitPreview(bitmask: bigint, count: number): string {
  let s = '0b';
  const take = Math.min(count, 128);
  for (let i = 0; i < take; i++) {
    s += (bitmask >> BigInt(i)) & 1n ? '1' : '0';
  }
  return s;
}
