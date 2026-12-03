'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { EquivalenceStrip } from '@/components/ui/EquivalenceStrip';
import { GateGraph } from '@/components/graph/GateGraph';
import { IconCopy } from '@/components/ui/Icons';

type VerifyResponse = {
  cpu: string;
  id: number;
  blockNumber: number;
  nIn: number;
  nOut: number;
  nState: number;
  gatesCount: number;
  netlistHex: string;
  label: string;
  labelHuman: string;
  sequential: boolean;
  sequentialMessage?: string;
  verifiedRows?: number;
  exhaustive?: boolean;
  evalProbes?: Array<{
    rowHex: string;
    oursHex: string;
    chainHex: string;
    match: boolean;
  }>;
  evalMatched?: boolean;
  evalError?: string;
  ourBitsPreview?: string;
  chainBitsPreview?: string;
  ourProbeBits?: string;
  minimalKnownGates?: number;
  minimalExample?: string;
  minimalSlug?: string;
};

const QUICK_EXAMPLES = [
  {
    label: '140-gate 8-bit adder',
    p: '0xb4b64d0270040e67a71d23d50a726d033cb0384a',
    c: '1',
  },
  {
    label: '72-gate 8-bit adder',
    p: '0xeab9f1fba310dbfd80cd2090679c80f155257f88',
    c: '6',
  },
  {
    label: 'Sequential LATCH (refused)',
    p: '0x839bdd6fa7a66416a609a735e11de5411b98574e',
    c: '5',
  },
];

export function VerifyClient({
  initialProcessor,
  initialCircuitId,
}: {
  initialProcessor: string;
  initialCircuitId: string;
}) {
  const [processor, setProcessor] = useState(
    initialProcessor || '0xb4b64d0270040e67a71d23d50a726d033cb0384a'
  );
  const [circuitId, setCircuitId] = useState(initialCircuitId || '1');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VerifyResponse | null>(null);
  const [copied, setCopied] = useState(false);

  const runVerify = useCallback(
    async (p: string, c: string) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch('/api/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ processor: p.trim(), circuitId: c.trim() }),
        });
        const json = (await res.json()) as VerifyResponse & { error?: string };
        if (!res.ok) {
          setError(json.error ?? 'Verification failed');
          setResult(null);
        } else {
          setResult(json);
        }
      } catch {
        setError('Network error while querying X Layer RPC.');
        setResult(null);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (initialProcessor && initialCircuitId) {
      runVerify(initialProcessor, initialCircuitId);
    }
  }, [initialProcessor, initialCircuitId, runVerify]);

  return (
    <div className="mx-auto max-w-[720px] space-y-8">
      <div>
        <p className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
          X Layer Mainnet · Live RPC
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-[32px] leading-[1.06] tracking-[-0.02em] md:text-[44px]">
          Verify an on-chain circuit
        </h1>
        <p className="mt-3 text-[16px] leading-[1.6] text-[var(--ink-soft)]">
          Enter a processor address and circuit ID. Terse fetches the raw TAP-02 netlist, classifies
          its truth table, and re-runs the chain&apos;s own <code className="font-[family-name:var(--font-mono)] text-[var(--ink)]">eval()</code>{' '}
          at the same block.
        </p>
      </div>

      {/* Stacked workbench inputs */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runVerify(processor, circuitId);
        }}
        className="space-y-4 rounded-[2px] border border-[var(--line)] bg-[var(--surface)] p-5"
      >
        <div>
          <label
            htmlFor="verify-processor"
            className="block font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]"
          >
            Processor address
          </label>
          <input
            id="verify-processor"
            type="text"
            value={processor}
            onChange={(e) => setProcessor(e.target.value)}
            placeholder="0x..."
            className="mt-1.5 h-12 w-full rounded-[2px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 font-[family-name:var(--font-mono)] text-[14px] text-[var(--ink)] focus-visible:border-[var(--ink-soft)] focus-visible:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="verify-circuit-id"
            className="block font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]"
          >
            Circuit ID
          </label>
          <input
            id="verify-circuit-id"
            type="number"
            min={1}
            value={circuitId}
            onChange={(e) => setCircuitId(e.target.value)}
            className="mt-1.5 h-12 w-full rounded-[2px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 font-[family-name:var(--font-mono)] text-[14px] text-[var(--ink)] focus-visible:border-[var(--ink-soft)] focus-visible:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-[2px] bg-[var(--ink)] px-5 text-[14px] font-medium text-[var(--bg)] transition-colors duration-[120ms] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] disabled:bg-[var(--surface-3)] disabled:text-[var(--ink-muted)]"
          >
            {loading ? 'Checking…' : 'Verify'}
          </button>

          <div className="flex flex-wrap gap-2">
            {QUICK_EXAMPLES.map((ex) => (
              <button
                key={ex.label}
                type="button"
                onClick={() => {
                  setProcessor(ex.p);
                  setCircuitId(ex.c);
                  runVerify(ex.p, ex.c);
                }}
                className="inline-flex h-9 items-center rounded-[2px] border border-[var(--line)] px-2.5 font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-soft)] transition-colors duration-[120ms] hover:border-[var(--line-strong)] hover:text-[var(--ink)]"
              >
                {ex.label}
              </button>
            ))}
          </div>
        </div>
      </form>

      {error && (
        <div
          role="alert"
          className="rounded-[2px] border border-[color-mix(in_srgb,var(--fail)_40%,transparent)] bg-[var(--surface)] p-4 font-[family-name:var(--font-mono)] text-[13px] text-[var(--fail)]"
        >
          {error}
        </div>
      )}

      {/* Result panel in reading order */}
      {result && (
        <section className="space-y-6" aria-live="polite">
          <EquivalenceStrip
            passed={result.sequential ? false : Boolean(result.evalMatched ?? !result.evalError)}
            verifiedRows={result.verifiedRows ?? 0}
            exhaustive={Boolean(result.exhaustive)}
            blockNumber={result.blockNumber}
            oursBits={result.ourProbeBits ?? result.ourBitsPreview}
            chainBits={result.chainBitsPreview}
            sequentialMessage={result.sequential ? result.sequentialMessage : undefined}
          />

          {result.evalError && !result.sequential && (
            <div className="rounded-[2px] border border-[color-mix(in_srgb,var(--fail)_40%,transparent)] bg-[var(--surface)] p-3 font-[family-name:var(--font-mono)] text-[12px] text-[var(--fail)]">
              {result.evalError}
            </div>
          )}

          <div className="rounded-[2px] border border-[var(--line)] bg-[var(--surface)] p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <p className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                  Decoded classification
                </p>
                <h2 className="mt-1 font-[family-name:var(--font-display)] text-[20px]">
                  {result.labelHuman}{' '}
                  <span className="font-[family-name:var(--font-mono)] text-[13px] text-[var(--ink-muted)]">
                    ({result.label})
                  </span>
                </h2>
              </div>
              <span className="font-[family-name:var(--font-mono)] text-[13px] text-[var(--ink-soft)] tabular-nums">
                {result.nIn}→{result.nOut} · {result.gatesCount} gates
              </span>
            </div>

            {!result.sequential &&
              result.minimalKnownGates !== undefined &&
              result.minimalKnownGates < result.gatesCount && (
                <p className="mt-4 border-t border-[var(--line)] pt-3 font-[family-name:var(--font-mono)] text-[13px] text-[var(--warn)]">
                  This circuit uses {result.gatesCount} gates. The smallest known equivalent uses{' '}
                  {result.minimalKnownGates}.{' '}
                  {result.minimalSlug && (
                    <Link href={`/catalogue/${result.minimalSlug}`} className="underline text-[var(--ink)]">
                      Inspect minimal twin
                    </Link>
                  )}
                </p>
              )}
          </div>

          {!result.sequential && (
            <GateGraph
              netlistHex={result.netlistHex}
              nIn={result.nIn}
              nOut={result.nOut}
              heightClass="h-[280px]"
              interactive
            />
          )}

          {/* Scrollable mono netlist */}
          <div className="rounded-[2px] border border-[var(--line)] bg-[var(--surface)] p-4">
            <div className="flex items-center justify-between">
              <span className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                Raw TAP-02 netlist ({(result.netlistHex.length - 2) / 2} bytes)
              </span>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(result.netlistHex);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
                className="inline-flex items-center gap-1.5 font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink-soft)] hover:text-[var(--ink)]"
              >
                <IconCopy size={16} className="h-3.5 w-3.5" />
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <pre className="scroll-fade-x mt-3 max-h-48 overflow-auto font-[family-name:var(--font-mono)] text-[12px] break-all text-[var(--ink-soft)]">
              {result.netlistHex}
            </pre>
          </div>
        </section>
      )}
    </div>
  );
}
