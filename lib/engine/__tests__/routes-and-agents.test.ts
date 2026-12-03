import { describe, expect, it, vi } from 'vitest';
import { decodeRunSlug, encodeRunSlug, executeRun, RunEvent } from '@/lib/agents/runner';
import { encodeTapeoutCalldata } from '@/lib/chain/client';
import { parseSpec } from '@/lib/engine/spec';

describe('Spec parser, runner, permalink, and calldata', () => {
  it('rejects unsupported syntax with ParseError rather than guessing', () => {
    const res = parseSpec('a:4; a ** 2 == 9');
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.clause.length).toBeGreaterThan(0);
      expect(res.error.message.length).toBeGreaterThan(0);
    }
  });

  it('runs deterministic arena end-to-end and round-trips permalink slug', async () => {
    const spec = 'amount:4, limit:4; amount <= limit';
    const events: RunEvent[] = [];
    const ctrl = new AbortController();
    const final = await executeRun(spec, 'deterministic', (ev) => events.push(ev), ctrl.signal);

    expect(final.type).toBe('ranked');
    if (final.type === 'ranked') {
      expect(final.halted).toBe(false);
      expect(final.winnerId).not.toBeNull();
      expect(final.candidates.every((c) => c.passed)).toBe(true);
      const decoded = decodeRunSlug(final.permalinkSlug);
      expect(decoded).toEqual({ specText: spec, mode: 'deterministic' });
      expect(encodeRunSlug(spec, 'deterministic')).toBe(final.permalinkSlug);
    }
  });

  it('halts when a Groq lane fails and resumes keeping completed lanes', async () => {
    const prevKey = process.env.GROQ_API_KEY;
    process.env.GROQ_API_KEY = 'test-only-dummy';

    const origFetch = globalThis.fetch;
    let callCount = 0;
    // Two models succeed with valid a AND b (3 gates), one model fails with 500
    globalThis.fetch = vi.fn(async (_url, init) => {
      callCount++;
      const body = JSON.parse(String(init?.body ?? '{}')) as { model?: string };
      if (body.model === 'qwen/qwen3.8-27b' && callCount <= 3) {
        return new Response(JSON.stringify({ error: { message: 'Temporary overload' } }), {
          status: 500,
        });
      }
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify({ gates: [[2, 3], [4, 4]] }) } }],
        }),
        { status: 200 }
      );
    }) as typeof fetch;

    try {
      const ctrl = new AbortController();
      const haltedRes = await executeRun('a:1, b:1; a and b', 'groq', () => undefined, ctrl.signal);
      expect(haltedRes.type).toBe('ranked');
      if (haltedRes.type === 'ranked') {
        expect(haltedRes.halted).toBe(true);
        const completed = Object.fromEntries(
          haltedRes.candidates.filter((c) => c.status === 'done').map((c) => [c.id, c])
        );
        expect(Object.keys(completed).length).toBe(2);

        // Resume only the failed lane
        const resumed = await executeRun(
          'a:1, b:1; a and b',
          'groq',
          () => undefined,
          ctrl.signal,
          completed
        );
        if (resumed.type === 'ranked') {
          expect(resumed.halted).toBe(false);
          expect(resumed.candidates.every((c) => c.status === 'done' && c.passed)).toBe(true);
        }
      }
    } finally {
      globalThis.fetch = origFetch;
      if (prevKey === undefined) delete process.env.GROQ_API_KEY;
      else process.env.GROQ_API_KEY = prevKey;
    }
  });

  it('halts with GROQ_API_KEY missing when key is absent and produces no verdict', async () => {
    const prevKey = process.env.GROQ_API_KEY;
    delete process.env.GROQ_API_KEY;
    try {
      const ctrl = new AbortController();
      const res = await executeRun('a:1, b:1; a and b', 'groq', () => undefined, ctrl.signal);
      expect(res.type).toBe('ranked');
      if (res.type === 'ranked') {
        expect(res.halted).toBe(true);
        expect(res.winnerId).toBeNull();
        expect(res.candidates.every((c) => c.status === 'failed' && c.errorClass === 'GROQ_API_KEY missing')).toBe(
          true
        );
      }
    } finally {
      if (prevKey !== undefined) process.env.GROQ_API_KEY = prevKey;
    }
  });

  it('encodes tapeout(bytes,uint32,uint32) with selector 0x7bd3ac1d', () => {
    const data = encodeTapeoutCalldata('0x00000002000003', 2, 1);
    expect(data.startsWith('0x7bd3ac1d')).toBe(true);
  });
});
