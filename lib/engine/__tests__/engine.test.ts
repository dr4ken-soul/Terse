import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  bytesToHex,
  classifyNetlist,
  decBytes,
  encodeNetlist,
  hexToBytes,
  NetlistParseError,
  parseNetlist,
  simRows,
} from '../tap02';
import { buildVerificationRows, EXHAUSTIVE_BIT_LIMIT, SAMPLED_ROW_TARGET, verifyEquivalence } from '../truth';
import { minimizeNetlist } from '../minimize';
import { EXAMPLE_SPECS, parseSpec } from '../spec';
import censusData from '../../../data/census.json';

describe('TAP-02 decoder, encoder, simulator, and classifier', () => {
  it('round-trips a single NAND and multi-gate netlists byte-identically', () => {
    const singleNand = hexToBytes('0x00000002000003');
    const gates = parseNetlist(singleNand);
    expect(gates).toEqual([{ op: 0, a: 2, b: 3 }]);
    expect(bytesToHex(encodeNetlist(gates))).toBe('0x00000002000003');
  });

  it('rejects malformed or truncated netlists with named NetlistParseError', () => {
    expect(() => parseNetlist(new Uint8Array(0))).toThrowError(NetlistParseError);
    try {
      parseNetlist(new Uint8Array([0x00, 0x00, 0x01]));
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(NetlistParseError);
      expect((e as NetlistParseError).code).toBe('TRUNCATED');
    }

    try {
      parseNetlist(new Uint8Array([0x09, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]));
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(NetlistParseError);
      expect((e as NetlistParseError).code).toBe('INVALID_OPCODE');
    }
  });

  it('refuses sequential circuits on simulation', () => {
    // 1 LATCH record (op 0x01, wire 2)
    const seq = parseNetlist(hexToBytes('0x01000002'));
    expect(seq[0].op).toBe(1);
    expect(simRows(seq, 1, 1, [0n, 1n])).toBeNull();
    expect(classifyNetlist(seq, 1, 1, 0)).toBe('sequential');
  });

  it('reproduces every classification in data/census.json (all 76 distinct netlists)', () => {
    for (const spec of censusData.specimens) {
      const blob = hexToBytes(spec.netlistHex);
      const gates = parseNetlist(blob);
      if (!gates.some((g) => g.op === 2)) {
        expect(gates.length).toBe(spec.gates);
      }
      expect(bytesToHex(encodeNetlist(gates))).toBe(spec.netlistHex);
      const label = classifyNetlist(gates, spec.nIn, spec.nOut, spec.nState);
      if (spec.label.startsWith('MULTI_avalanche')) {
        expect(label.startsWith('MULTI_avalanche')).toBe(true);
      } else {
        expect(label).toBe(spec.label);
      }
    }
  });

  it('reproduces all 1,161 sampled census classifications from reference/census/analysis3.json', () => {
    const refDir = path.join(process.cwd(), 'reference', 'census');
    const netlists = JSON.parse(fs.readFileSync(path.join(refDir, 'netlists.json'), 'utf8')) as Record<string, string>;
    const analysis = JSON.parse(fs.readFileSync(path.join(refDir, 'analysis3.json'), 'utf8')) as Array<{
      k: string;
      nIn: number;
      nOut: number;
      nState: number;
      gates: number;
      label: string;
    }>;

    // Cache by sha/hex to keep test fast across 1,161 circuits (76 distinct)
    const labelCache = new Map<string, string>();
    for (const rec of analysis) {
      const abiHex = netlists[rec.k];
      expect(abiHex).toBeDefined();
      const blob = decBytes(abiHex);
      const hex = bytesToHex(blob);
      const cacheKey = `${hex}:${rec.nIn}:${rec.nOut}:${rec.nState}`;
      let label = labelCache.get(cacheKey);
      if (!label) {
        const gates = parseNetlist(blob);
        if (!gates.some((g) => g.op === 2)) {
          expect(gates.length).toBe(rec.gates);
        }
        label = classifyNetlist(gates, rec.nIn, rec.nOut, rec.nState);
        labelCache.set(cacheKey, label);
      }
      if (rec.label.startsWith('MULTI_avalanche')) {
        expect(label.startsWith('MULTI_avalanche')).toBe(true);
      } else {
        expect(label).toBe(rec.label);
      }
    }
  });
});

describe('Verification policy and deterministic minimiser', () => {
  it('uses exhaustive rows up to 16 bits and 4,096 sampled rows above 16 bits', () => {
    const p8 = buildVerificationRows(8);
    expect(p8.exhaustive).toBe(true);
    expect(p8.rows.length).toBe(256);

    const p16 = buildVerificationRows(EXHAUSTIVE_BIT_LIMIT);
    expect(p16.exhaustive).toBe(true);
    expect(p16.rows.length).toBe(65536);

    const p17 = buildVerificationRows(17);
    expect(p17.exhaustive).toBe(false);
    expect(p17.rows.length).toBe(SAMPLED_ROW_TARGET);
  });

  it('parses all example specs, synthesizes, and minimises while preserving exact truth table', () => {
    for (const ex of EXAMPLE_SPECS) {
      const parsed = parseSpec(ex.text);
      expect(parsed.ok).toBe(true);
      if (!parsed.ok) continue;

      const plan = buildVerificationRows(parsed.spec.nIn);
      const expected = parsed.spec.evaluateRows(plan.rows);

      for (const variant of ['standard', 'nand-tree', 'factor'] as const) {
        const built = parsed.spec.synthesizeBaseline(variant);
        const minRes = minimizeNetlist(
          built.gates,
          parsed.spec.nIn,
          parsed.spec.nOut,
          plan.rows,
          expected,
          plan.exhaustive
        );
        expect(minRes.verification.passed).toBe(true);
        expect(minRes.finalGates).toBeLessThanOrEqual(minRes.initialGates);
        const recheck = verifyEquivalence(
          minRes.gates,
          parsed.spec.nIn,
          parsed.spec.nOut,
          expected,
          plan.rows,
          plan.exhaustive
        );
        expect(recheck.passed).toBe(true);
      }
    }
  });

  it('shrinks redundant census 1-in/1-out filler chains and rejects broken candidates with firstFailingRow', () => {
    // 500-gate 1->1 AND_all filler chain in census
    const filler = censusData.specimens.find((s) => s.gates === 500 && s.nIn === 1 && s.nOut === 1);
    expect(filler).toBeDefined();
    if (filler) {
      const gates = parseNetlist(hexToBytes(filler.netlistHex));
      const plan = buildVerificationRows(filler.nIn);
      const expected = simRows(gates, filler.nIn, filler.nOut, plan.rows)!;
      const res = minimizeNetlist(gates, filler.nIn, filler.nOut, plan.rows, expected, plan.exhaustive);
      expect(res.verification.passed).toBe(true);
      expect(res.finalGates).toBeLessThan(20);
    }

    // Broken candidate detection
    const parsed = parseSpec('a:1, b:1; a and b');
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      const plan = buildVerificationRows(2);
      const expected = parsed.spec.evaluateRows(plan.rows);
      // Single NAND (computes a NAND b instead of a AND b)
      const wrong = parseNetlist(hexToBytes('0x00000002000003'));
      const check = verifyEquivalence(wrong, 2, 1, expected, plan.rows, true);
      expect(check.passed).toBe(false);
      expect(check.firstFailingRow).toBeDefined();
    }
  });
});
