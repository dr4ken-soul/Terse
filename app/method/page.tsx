import React from 'react';
import censusData from '@/data/census.json';
import {
  DiagramChainEval,
  DiagramEquivalenceSweep,
  DiagramMinimiser,
  DiagramSpecToVectors,
} from '@/components/method/MethodDiagrams';

export default function MethodPage() {
  const fullAdder = censusData.specimens.find(
    (s) => s.cpu === '0xca6fa40e0b548aba9132f3f5050ee4c4c5eb7340' && s.id === 1
  )!;
  const minimalAdder8 = censusData.specimens.find(
    (s) => s.cpu === '0xeab9f1fba310dbfd80cd2090679c80f155257f88' && s.id === 6
  )!;

  return (
    <article className="mx-auto max-w-[68ch] space-y-12">
      <header className="space-y-4 border-b border-[var(--line)] pb-8">
        <p className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
          Method · TAP-02 &amp; Equivalence
        </p>
        <h1 className="font-[family-name:var(--font-display)] text-[32px] leading-[1.06] tracking-[-0.02em] md:text-[44px]">
          How Terse weighs and cuts a circuit
        </h1>
        <p className="text-[16px] leading-[1.6] text-[var(--ink)]">
          A circuit with twice the gates it needs costs twice as much to ship. Terse finds the
          smaller one. Three models propose, a minimiser cuts, and the chain&apos;s own{' '}
          <code className="font-[family-name:var(--font-mono)]">eval()</code> agrees with ours on
          every row.
        </p>
      </header>

      {/* Rung 1 */}
      <section id="rung-1" className="space-y-4">
        <h2 className="font-[family-name:var(--font-display)] text-[20px] md:text-[24px]">
          1. Spec to vectors
        </h2>
        <p className="text-[16px] leading-[1.6] text-[var(--ink-soft)]">
          A buyer describes a rule with named bit widths—such as{' '}
          <code className="font-[family-name:var(--font-mono)] text-[var(--ink)]">
            amount:4, limit:4; amount &lt;= limit
          </code>
          . Terse parses the expression strictly into LSB-first input vectors and refuses ambiguous
          clauses rather than guessing.
        </p>
        <DiagramSpecToVectors />
      </section>

      {/* Rung 2 */}
      <section id="rung-2" className="space-y-4">
        <h2 className="font-[family-name:var(--font-display)] text-[20px] md:text-[24px]">
          2. Candidate to minimiser
        </h2>
        <p className="text-[16px] leading-[1.6] text-[var(--ink-soft)]">
          Three models propose compact JSON NAND arrays against the spec. A deterministic
          minimiser folds constants, eliminates double inversions, deduplicates common
          subexpressions, prunes dead wires, and tests gate bypasses against the truth table until a
          fixed point is reached.
        </p>
        <DiagramMinimiser />
      </section>

      {/* Rung 3 */}
      <section id="rung-3" className="space-y-4">
        <h2 className="font-[family-name:var(--font-display)] text-[20px] md:text-[24px]">
          3. The equivalence sweep
        </h2>
        <p className="text-[16px] leading-[1.6] text-[var(--ink-soft)]">
          Up to 16 input bits (65,536 rows), Terse evaluates every single input combination in one
          bit-parallel BigInt pass. Above 16 input bits, it tests 4,096 structured and seeded random
          vectors and labels the result <code className="font-[family-name:var(--font-mono)] text-[var(--ink)]">SAMPLED</code>—never{' '}
          <code className="font-[family-name:var(--font-mono)] text-[var(--ink)]">PASSES</code>.
        </p>
        <DiagramEquivalenceSweep
          netlistHex={fullAdder.netlistHex}
          nIn={fullAdder.nIn}
          nOut={fullAdder.nOut}
        />
      </section>

      {/* Rung 4 */}
      <section id="rung-4" className="space-y-4">
        <h2 className="font-[family-name:var(--font-display)] text-[20px] md:text-[24px]">
          4. Our bits versus eval()
        </h2>
        <p className="text-[16px] leading-[1.6] text-[var(--ink-soft)]">
          Tape-out burns one NAND transistor per gate, minted with OKB. Before any user signs, Terse
          reads <code className="font-[family-name:var(--font-mono)] text-[var(--ink)]">TAPEOUT_FEE()</code> and
          transistor pricing live from X Layer, and after tape-out re-runs the processor&apos;s own{' '}
          <code className="font-[family-name:var(--font-mono)] text-[var(--ink)]">eval()</code> beside our
          simulator. Sequential circuits (<code className="font-[family-name:var(--font-mono)] text-[var(--ink)]">nState &gt; 0</code>)
          are refused because <code className="font-[family-name:var(--font-mono)] text-[var(--ink)]">eval()</code> reverts on LATCH records.
        </p>
        <DiagramChainEval
          netlistHex={minimalAdder8.netlistHex}
          nIn={minimalAdder8.nIn}
          nOut={minimalAdder8.nOut}
        />
      </section>

      {/* Required Disclosure */}
      <section className="rounded-[2px] border border-[var(--line-strong)] bg-[var(--surface)] p-5">
        <h2 className="font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.12em] text-[var(--warn)]">
          Contract disclosure
        </h2>
        <p className="mt-2 text-[14px] leading-[1.6] text-[var(--ink-soft)]">
          TapeOut contracts on X Layer (factory{' '}
          <code className="font-[family-name:var(--font-mono)] text-[var(--ink)]">
            0x1f09DAeFA827f02CBb40967cc91b259763760761
          </code>
          , circuit market, processors, and transistor tokens) are unaudited, upgradeable proxy
          contracts, and their owner can change fees at any moment. Terse always reads fees live
          from chain before building a transaction and never hardcodes fee values.
        </p>
      </section>
    </article>
  );
}
