'use client';

import React, { useEffect, useRef, useState } from 'react';
import { GateGraph } from '@/components/graph/GateGraph';
import { useApp } from '@/components/providers/AppProvider';

/**
 * Rung 1: Spec -> Vectors (hand-authored SVG on 8px module, 2px stroke)
 */
export function DiagramSpecToVectors() {
  return (
    <div className="rounded-[2px] border border-[var(--line)] bg-[var(--surface)] p-4">
      <svg
        viewBox="0 0 640 160"
        className="h-auto w-full"
        role="img"
        aria-label="Diagram showing rule text parsed into named LSB-first input vectors and expected output bits"
      >
        <rect x="8" y="32" width="168" height="96" fill="#111417" stroke="rgba(243,245,246,0.28)" strokeWidth="1.5" />
        <text x="24" y="64" fill="#79838A" fontSize="11" fontFamily="monospace">RULE TEXT</text>
        <text x="24" y="88" fill="#F3F5F6" fontSize="13" fontFamily="monospace">amount &lt;= limit</text>
        <text x="24" y="108" fill="#B6BEC3" fontSize="11" fontFamily="monospace">8 input bits</text>

        <path d="M184 80H232M224 72L232 80L224 88" fill="none" stroke="#B6BEC3" strokeWidth="2" strokeLinecap="square" />

        <rect x="240" y="24" width="168" height="112" fill="#111417" stroke="rgba(243,245,246,0.28)" strokeWidth="1.5" />
        <text x="256" y="52" fill="#79838A" fontSize="11" fontFamily="monospace">TRUTH TABLE</text>
        <text x="256" y="76" fill="#F3F5F6" fontSize="12" fontFamily="monospace">0000 0000 -&gt; 1</text>
        <text x="256" y="96" fill="#F3F5F6" fontSize="12" fontFamily="monospace">0001 0000 -&gt; 0</text>
        <text x="256" y="116" fill="#79838A" fontSize="11" fontFamily="monospace">256 exact rows</text>

        <path d="M416 80H464M456 72L464 80L456 88" fill="none" stroke="#B6BEC3" strokeWidth="2" strokeLinecap="square" />

        <rect x="472" y="32" width="160" height="96" fill="#111417" stroke="#37D67A" strokeOpacity="0.5" strokeWidth="1.5" />
        <text x="488" y="64" fill="#79838A" fontSize="11" fontFamily="monospace">VERIFICATION PLAN</text>
        <text x="488" y="88" fill="#37D67A" fontSize="12" fontFamily="monospace">EXHAUSTIVE &lt;=16b</text>
        <text x="488" y="108" fill="#B6BEC3" fontSize="11" fontFamily="monospace">4,096 sampled &gt;16b</text>
      </svg>
    </div>
  );
}

/**
 * Rung 2: Candidate -> Minimiser (hand-authored SVG on 8px module)
 */
export function DiagramMinimiser() {
  return (
    <div className="rounded-[2px] border border-[var(--line)] bg-[var(--surface)] p-4">
      <svg
        viewBox="0 0 640 160"
        className="h-auto w-full"
        role="img"
        aria-label="Diagram showing three candidate netlists shrunk by constant folding, CSE, and redundancy removal"
      >
        <rect x="8" y="16" width="144" height="32" fill="#111417" stroke="rgba(243,245,246,0.2)" />
        <text x="20" y="36" fill="#B6BEC3" fontSize="12" fontFamily="monospace">gpt-oss-120b</text>
        <rect x="8" y="64" width="144" height="32" fill="#111417" stroke="rgba(243,245,246,0.2)" />
        <text x="20" y="84" fill="#B6BEC3" fontSize="12" fontFamily="monospace">qwen3.8-27b</text>
        <rect x="8" y="112" width="144" height="32" fill="#111417" stroke="rgba(243,245,246,0.2)" />
        <text x="20" y="132" fill="#B6BEC3" fontSize="12" fontFamily="monospace">gpt-oss-20b</text>

        <path d="M160 32H216M160 80H216M160 128H216M216 32V128M216 80H264" fill="none" stroke="#79838A" strokeWidth="2" strokeLinecap="square" />

        <rect x="272" y="24" width="184" height="112" fill="#111417" stroke="rgba(243,245,246,0.28)" />
        <text x="288" y="52" fill="#79838A" fontSize="11" fontFamily="monospace">FIXED-POINT PASSES</text>
        <text x="288" y="76" fill="#F3F5F6" fontSize="12" fontFamily="monospace">1. Double-NOT &amp; CSE</text>
        <text x="288" y="96" fill="#F3F5F6" fontSize="12" fontFamily="monospace">2. Dead-wire prune</text>
        <text x="288" y="116" fill="#F3F5F6" fontSize="12" fontFamily="monospace">3. Equivalence bypass</text>

        <path d="M464 80H504M496 72L504 80L496 88" fill="none" stroke="#37D67A" strokeWidth="2" strokeLinecap="square" />

        <rect x="512" y="40" width="120" height="80" fill="#111417" stroke="#37D67A" strokeOpacity="0.6" />
        <text x="526" y="72" fill="#79838A" fontSize="11" fontFamily="monospace">WINNER</text>
        <text x="526" y="96" fill="#37D67A" fontSize="14" fontFamily="monospace">smallest</text>
      </svg>
    </div>
  );
}

/**
 * Rung 3: Real netlist dagre graph + the ONLY scroll-linked element in the product.
 * Bar fill (scaleX 0 -> 1) driven by section scroll progress, reversible, static under reduced motion.
 */
export function DiagramEquivalenceSweep({
  netlistHex,
  nIn,
  nOut,
}: {
  netlistHex: string;
  nIn: number;
  nOut: number;
}) {
  const { resolvedReducedMotion } = useApp();
  const sectionRef = useRef<HTMLDivElement | null>(null);
  const [progress, setProgress] = useState(1);

  useEffect(() => {
    if (resolvedReducedMotion) {
      setProgress(1);
      return;
    }

    const update = () => {
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      // Reversible progress 0 -> 1 as diagram travels through middle viewport
      const raw = (vh - rect.top) / (vh * 0.65);
      setProgress(Math.max(0.08, Math.min(1, raw)));
    };

    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [resolvedReducedMotion]);

  return (
    <div ref={sectionRef} className="space-y-3 rounded-[2px] border border-[var(--line)] bg-[var(--surface)] p-4">
      <div className="flex items-center justify-between font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
        <span>Real 9-gate Full Adder (0xca6fa4…7340:1)</span>
        <span>bit-parallel sweep</span>
      </div>
      <GateGraph netlistHex={netlistHex} nIn={nIn} nOut={nOut} heightClass="h-[220px]" interactive={false} />
      <div className="space-y-1.5">
        <div className="h-1.5 w-full overflow-hidden rounded-[2px] bg-[var(--surface-3)]">
          <div
            className="h-full origin-left bg-[var(--pass)]"
            style={{ transform: `scaleX(${resolvedReducedMotion ? 1 : progress})` }}
          />
        </div>
        <div className="flex justify-between font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-soft)] tabular-nums">
          <span>8 of 8 rows swept in 1 BigInt pass</span>
          <span>{Math.round((resolvedReducedMotion ? 1 : progress) * 100)}%</span>
        </div>
      </div>
    </div>
  );
}

/**
 * Rung 4: Real netlist dagre graph comparing local bit-parallel simulation with live eval()
 */
export function DiagramChainEval({
  netlistHex,
  nIn,
  nOut,
}: {
  netlistHex: string;
  nIn: number;
  nOut: number;
}) {
  return (
    <div className="space-y-3 rounded-[2px] border border-[var(--line)] bg-[var(--surface)] p-4">
      <div className="flex items-center justify-between font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
        <span>72-gate 8-bit Adder + Carry-In (0xeab9f1…7f88:6)</span>
        <span className="text-[var(--pass)]">ours === eval()</span>
      </div>
      <GateGraph
        netlistHex={netlistHex}
        nIn={nIn}
        nOut={nOut}
        heightClass="h-[240px]"
        interactive={false}
        maxRenderGates={72}
      />
      <div className="grid grid-cols-1 gap-2 border-t border-[var(--line)] pt-3 font-[family-name:var(--font-mono)] text-[12px] sm:grid-cols-2">
        <div className="text-[var(--ink-soft)]">
          ours: <span className="text-[var(--ink)]">~(wires[a] &amp; wires[b])</span>
        </div>
        <div className="text-[var(--ink-soft)]">
          chain: <span className="text-[var(--ink)]">eval(id, lsbBytes)</span>
        </div>
      </div>
    </div>
  );
}
