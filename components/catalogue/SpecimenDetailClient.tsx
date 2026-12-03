'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { formatEther } from 'viem';
import { GateGraph } from '@/components/graph/GateGraph';
import { Numeral } from '@/components/ui/Numeral';
import { IconArrowLeft, IconCopy } from '@/components/ui/Icons';
import { formatLabelHuman } from '@/lib/engine/tap02';
import { useApp } from '@/components/providers/AppProvider';
import { SpecimenItem } from './CatalogueClient';

export function SpecimenDetailClient({
  specimen,
  snapshotBlock,
  transistorUnitPriceWei,
  priceBlockNumber,
}: {
  specimen: SpecimenItem;
  snapshotBlock: number;
  transistorUnitPriceWei: string | null;
  priceBlockNumber: number | null;
}) {
  const { resolvedReducedMotion } = useApp();
  const titleRef = useRef<HTMLDivElement | null>(null);
  const [morphDelta, setMorphDelta] = useState<{ x: number; y: number; sx: number; sy: number } | null>(
    null
  );
  const [copied, setCopied] = useState(false);

  // Shared-element morph from catalogue card origin rect -> detail title block (320ms, --ease-inout)
  useEffect(() => {
    if (resolvedReducedMotion) return;
    try {
      const raw = sessionStorage.getItem('terse.morphOrigin');
      if (!raw) return;
      sessionStorage.removeItem('terse.morphOrigin');
      const origin = JSON.parse(raw) as {
        slug: string;
        left: number;
        top: number;
        width: number;
        height: number;
      };
      if (origin.slug !== specimen.slug || !titleRef.current) return;
      const dest = titleRef.current.getBoundingClientRect();
      if (dest.width > 0 && dest.height > 0) {
        setMorphDelta({
          x: origin.left - dest.left,
          y: origin.top - dest.top,
          sx: Math.max(0.4, origin.width / dest.width),
          sy: Math.max(0.4, origin.height / dest.height),
        });
      }
    } catch {
      // ignore
    }
  }, [specimen.slug, resolvedReducedMotion]);

  const okbSaving =
    transistorUnitPriceWei && specimen.savingGates > 0
      ? `${Number(formatEther(BigInt(specimen.savingGates) * BigInt(transistorUnitPriceWei))).toFixed(5)} OKB`
      : null;

  const copyNetlistWithComment = async () => {
    const comment = `// Terse specimen ${specimen.slug} (${specimen.cpu}:${specimen.id}, census block ${snapshotBlock})\n`;
    await navigator.clipboard.writeText(comment + specimen.netlistHex);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <Link
          href="/catalogue"
          className="inline-flex h-10 items-center gap-2 rounded-[2px] border border-[var(--line)] px-3 text-[13px] text-[var(--ink-soft)] hover:border-[var(--line-strong)] hover:text-[var(--ink)]"
        >
          <IconArrowLeft size={16} />
          <span>Back to catalogue</span>
        </Link>
      </div>

      <motion.div
        ref={titleRef}
        initial={
          morphDelta && !resolvedReducedMotion
            ? {
                x: morphDelta.x,
                y: morphDelta.y,
                scaleX: morphDelta.sx,
                scaleY: morphDelta.sy,
                opacity: 0.85,
              }
            : resolvedReducedMotion
              ? { opacity: 0 }
              : false
        }
        animate={{ x: 0, y: 0, scaleX: 1, scaleY: 1, opacity: 1 }}
        transition={
          resolvedReducedMotion
            ? { duration: 0.12 }
            : { duration: 0.32, ease: [0.65, 0, 0.35, 1] }
        }
        className="origin-top-left border-b border-[var(--line)] pb-6"
      >
        <p className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
          {specimen.label} · {specimen.nIn}→{specimen.nOut} · {specimen.copies} copies in sample
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-[32px] leading-[1.06] tracking-[-0.02em] md:text-[44px]">
          {formatLabelHuman(specimen.label)}
        </h1>
      </motion.div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {/* Left: Graph + Netlist */}
        <div className="space-y-4">
          <GateGraph
            netlistHex={specimen.netlistHex}
            nIn={specimen.nIn}
            nOut={specimen.nOut}
            heightClass="h-[340px]"
            interactive
          />

          <div className="rounded-[2px] border border-[var(--line)] bg-[var(--surface)] p-4">
            <div className="flex items-center justify-between">
              <span className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                TAP-02 bytes ({(specimen.netlistHex.length - 2) / 2} bytes)
              </span>
              <span className="font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-muted)]">
                sha256 {specimen.sha.slice(0, 12)}…
              </span>
            </div>
            <pre className="scroll-fade-x mt-3 max-h-56 overflow-auto font-[family-name:var(--font-mono)] text-[12px] break-all text-[var(--ink-soft)]">
              {specimen.netlistHex}
            </pre>
          </div>
        </div>

        {/* Right: Evidence */}
        <aside className="space-y-4 rounded-[2px] border border-[var(--line-strong)] bg-[var(--surface)] p-5 lg:self-start">
          <h2 className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
            Specimen evidence
          </h2>

          <dl className="space-y-3 font-[family-name:var(--font-mono)] text-[13px] tabular-nums">
            <div className="flex justify-between border-b border-[var(--line)] pb-2">
              <dt className="text-[var(--ink-muted)]">Gates deployed</dt>
              <dd className="text-[var(--ink)]">
                <Numeral value={specimen.gates} />
              </dd>
            </div>
            <div className="flex justify-between border-b border-[var(--line)] pb-2">
              <dt className="text-[var(--ink-muted)]">Minimal known</dt>
              <dd className="text-[var(--ink)]">
                <Numeral value={specimen.minimalGates} />
              </dd>
            </div>
            <div className="flex justify-between border-b border-[var(--line)] pb-2">
              <dt className="text-[var(--ink-muted)]">Gate saving</dt>
              <dd className={specimen.savingGates > 0 ? 'text-[var(--pass)]' : 'text-[var(--ink-muted)]'}>
                {specimen.savingGates > 0 ? `${specimen.savingGates} gates` : '0'}
                {okbSaving ? ` (${okbSaving})` : ''}
              </dd>
            </div>
            <div className="flex justify-between border-b border-[var(--line)] pb-2">
              <dt className="text-[var(--ink-muted)]">Example circuit</dt>
              <dd className="text-right break-all text-[var(--ink-soft)]">
                {specimen.cpu.slice(0, 10)}…:{specimen.id}
              </dd>
            </div>
            <div className="flex justify-between border-b border-[var(--line)] pb-2">
              <dt className="text-[var(--ink-muted)]">Snapshot block</dt>
              <dd className="text-[var(--ink-soft)]">{snapshotBlock.toLocaleString('en-US')}</dd>
            </div>
            {priceBlockNumber !== null && (
              <div className="flex justify-between border-b border-[var(--line)] pb-2">
                <dt className="text-[var(--ink-muted)]">Live fee block</dt>
                <dd className="text-[var(--ink-soft)]">{priceBlockNumber.toLocaleString('en-US')}</dd>
              </div>
            )}
          </dl>

          <p className="text-[13px] leading-[1.5] text-[var(--ink-soft)]">
            Licence: free to inspect and verify during X Layer TapeOut Accelerate; commercial
            catalogue licence applies for production reuse.
          </p>

          <div className="space-y-2 pt-2">
            <button
              type="button"
              onClick={copyNetlistWithComment}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-[2px] bg-[var(--ink)] px-5 text-[14px] font-medium text-[var(--bg)] transition-colors duration-[120ms] hover:bg-white"
            >
              <IconCopy size={16} />
              <span>{copied ? 'Copied netlist with block comment' : 'Take the netlist'}</span>
            </button>
            <Link
              href={`/verify?p=${encodeURIComponent(specimen.cpu)}&c=${specimen.id}`}
              className="inline-flex h-12 w-full items-center justify-center rounded-[2px] border border-[var(--line-strong)] px-4 text-[14px] text-[var(--ink)] transition-colors duration-[120ms] hover:border-[var(--ink-soft)]"
            >
              Verify live on chain
            </Link>
            {specimen.savingGates > 0 && specimen.minimalSlug !== specimen.slug && (
              <Link
                href={`/catalogue/${specimen.minimalSlug}`}
                className="inline-flex h-10 w-full items-center justify-center font-[family-name:var(--font-mono)] text-[12px] text-[var(--pass)] underline"
              >
                Jump to {specimen.minimalGates}-gate minimal twin
              </Link>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
