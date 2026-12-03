import React from 'react';
import Link from 'next/link';
import { decodeRunSlug, executeRun } from '@/lib/agents/runner';
import { GateGraph } from '@/components/graph/GateGraph';
import { EquivalenceStrip } from '@/components/ui/EquivalenceStrip';
import { Numeral } from '@/components/ui/Numeral';
import { RunPermalinkActions } from '@/components/arena/RunPermalinkActions';

export const dynamic = 'force-dynamic';

export default async function RunPermalinkPage({
  params,
}: {
  params: Promise<{ run: string }>;
}) {
  const { run } = await params;
  const decoded = decodeRunSlug(run);

  if (!decoded) {
    return (
      <div className="mx-auto max-w-[820px] space-y-4">
        <h1 className="font-[family-name:var(--font-display)] text-[32px] leading-[1.06]">
          Invalid run permalink
        </h1>
        <p className="text-[16px] text-[var(--ink-soft)]">
          This URL does not encode a valid Terse rule specification.
        </p>
        <Link
          href="/"
          className="inline-flex h-12 items-center rounded-[2px] border border-[var(--line-strong)] px-4 text-[14px] text-[var(--ink)]"
        >
          Return to Arena
        </Link>
      </div>
    );
  }

  // Recompute deterministically on the server from URL-encoded spec
  const mode = decoded.mode === 'groq' && process.env.GROQ_API_KEY ? 'groq' : 'deterministic';
  const ctrl = new AbortController();
  let rankedEvent: Extract<Awaited<ReturnType<typeof executeRun>>, { type: 'ranked' }> | null = null;
  let errorMsg: string | null = null;

  try {
    const res = await executeRun(decoded.specText, mode, () => undefined, ctrl.signal);
    if (res.type === 'ranked') rankedEvent = res;
  } catch (err) {
    errorMsg = err instanceof Error ? err.message : 'Unable to recompute run.';
  }

  if (!rankedEvent) {
    return (
      <div className="mx-auto max-w-[820px] space-y-4">
        <h1 className="font-[family-name:var(--font-display)] text-[32px] leading-[1.06]">
          Run recomputation failed
        </h1>
        <p className="font-[family-name:var(--font-mono)] text-[14px] text-[var(--fail)]">
          {errorMsg ?? 'Unknown parse error'}
        </p>
      </div>
    );
  }

  const winner =
    rankedEvent.candidates.find((c) => c.id === rankedEvent.winnerId) ??
    rankedEvent.candidates[0];

  return (
    <article className="mx-auto max-w-[820px] space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--line)] pb-6">
        <div>
          <p className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
            Run report · Recomputed at request time
          </p>
          <h1 className="mt-2 font-[family-name:var(--font-display)] text-[32px] leading-[1.06] tracking-[-0.02em]">
            Verified netlist report
          </h1>
        </div>
        <RunPermalinkActions specText={decoded.specText} />
      </div>

      {/* Spec */}
      <section className="rounded-[2px] border border-[var(--line)] bg-[var(--surface)] p-4">
        <h2 className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
          Specification
        </h2>
        <pre className="mt-2 whitespace-pre-wrap font-[family-name:var(--font-mono)] text-[14px] text-[var(--ink)]">
          {decoded.specText}
        </pre>
      </section>

      {/* Candidate Table */}
      <section className="overflow-x-auto rounded-[2px] border border-[var(--line)] bg-[var(--surface)]">
        <table className="w-full border-collapse [&_th]:h-10 [&_th]:border-b [&_th]:border-[var(--line-strong)] [&_th]:px-4 [&_th]:text-left [&_td]:h-12 [&_td]:border-b [&_td]:border-[var(--line)] [&_td]:px-4 [&_td]:text-left">
          <thead>
            <tr className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.1em] text-[var(--ink-muted)]">
              <th>Agent</th>
              <th>Model</th>
              <th>Gates</th>
              <th>Rows</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rankedEvent.candidates.map((c) => (
              <tr
                key={c.id}
                className={c.id === winner?.id ? 'bg-[var(--surface-2)] shadow-[inset_2px_0_0_var(--ink)]' : ''}
              >
                <td className="font-[family-name:var(--font-mono)] text-[13px]">{c.shortName}</td>
                <td className="font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink-muted)]">
                  {c.model}
                </td>
                <td>
                  <Numeral value={c.gates} className="text-[14px]" />
                </td>
                <td className="font-[family-name:var(--font-mono)] text-[13px] text-[var(--ink-soft)] tabular-nums">
                  {c.verifiedRows.toLocaleString('en-US')} ({c.exhaustive ? 'exact' : 'sampled'})
                </td>
                <td className="font-[family-name:var(--font-mono)] text-[12px]">
                  {c.passed ? (
                    <span className="text-[var(--pass)]">{c.exhaustive ? 'PASSES' : 'SAMPLED'}</span>
                  ) : (
                    <span className="text-[var(--fail)]">{c.errorClass ?? 'FAILS'}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Winner Graph & Equivalence */}
      {winner && winner.netlistHex !== '0x' && (
        <section className="space-y-4">
          <h2 className="font-[family-name:var(--font-display)] text-[20px]">
            Selected candidate ({winner.shortName}, {winner.gates} gates)
          </h2>
          <GateGraph
            netlistHex={winner.netlistHex}
            nIn={winner.nIn}
            nOut={winner.nOut}
            heightClass="h-[280px]"
            interactive
          />
          <EquivalenceStrip
            passed={winner.passed}
            verifiedRows={winner.verifiedRows}
            exhaustive={winner.exhaustive}
            oursBits={winner.actualSampleBits}
            ticks={winner.ticks}
            firstFailingRow={winner.firstFailingRow}
          />
          <div className="rounded-[2px] border border-[var(--line)] bg-[var(--surface)] p-4">
            <p className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
              TAP-02 netlist hex
            </p>
            <pre className="scroll-fade-x mt-2 overflow-x-auto font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink-soft)]">
              {winner.netlistHex}
            </pre>
          </div>
        </section>
      )}
    </article>
  );
}
