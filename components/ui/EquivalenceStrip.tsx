'use client';

import React from 'react';
import { IconCheck, IconClose } from './Icons';

type EquivalenceStripProps = {
  passed: boolean;
  verifiedRows: number;
  exhaustive: boolean;
  blockNumber?: number;
  blockLabel?: string;
  oursBits?: string;
  chainBits?: string;
  ticks?: boolean[];
  firstFailingRow?: {
    row: number;
    expected: number;
    got: number;
  };
  sequentialMessage?: string;
  className?: string;
};

export function EquivalenceStrip({
  passed,
  verifiedRows,
  exhaustive,
  blockNumber,
  blockLabel,
  oursBits = '0b',
  chainBits,
  ticks,
  firstFailingRow,
  sequentialMessage,
  className = '',
}: EquivalenceStripProps) {
  if (sequentialMessage) {
    return (
      <div
        className={`rounded-[2px] border border-[var(--line-strong)] bg-[var(--surface-2)] p-4 ${className}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-[2px] border border-[color-mix(in_srgb,var(--warn)_40%,transparent)] px-2 py-1 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.1em] text-[var(--warn)]">
            SEQUENTIAL
          </span>
          {blockNumber !== undefined && (
            <span className="font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink-muted)] tabular-nums">
              {blockLabel ? `${blockLabel} · ` : ''}block {blockNumber.toLocaleString('en-US')}
            </span>
          )}
        </div>
        <p className="mt-3 font-[family-name:var(--font-mono)] text-[13px] text-[var(--ink-soft)]">
          {sequentialMessage}
        </p>
      </div>
    );
  }

  const chipLabel = !passed ? 'FAILS' : exhaustive ? 'PASSES' : 'SAMPLED';
  const chipClass = !passed
    ? 'border-[color-mix(in_srgb,var(--fail)_40%,transparent)] text-[var(--fail)]'
    : exhaustive
      ? 'border-[color-mix(in_srgb,var(--pass)_40%,transparent)] text-[var(--pass)]'
      : 'border-[color-mix(in_srgb,var(--warn)_40%,transparent)] text-[var(--warn)]';

  const tickArr = ticks && ticks.length > 0 ? ticks : new Array(48).fill(passed);

  return (
    <div
      className={`rounded-[2px] border border-[var(--line-strong)] bg-[var(--surface-2)] p-4 ${className}`}
    >
      {/* Row 1: status chip, rows checked, block number */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2 py-1 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.1em] ${chipClass}`}
          >
            {chipLabel}
            {passed ? <IconCheck size={16} className="h-3.5 w-3.5" /> : <IconClose size={16} className="h-3.5 w-3.5" />}
          </span>
          <span className="font-[family-name:var(--font-mono)] text-[13px] text-[var(--ink)] tabular-nums">
            {exhaustive
              ? `${verifiedRows.toLocaleString('en-US')} of ${verifiedRows.toLocaleString('en-US')} rows checked`
              : `${verifiedRows.toLocaleString('en-US')} sampled rows`}
          </span>
        </div>

        {blockNumber !== undefined && (
          <span className="font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink-muted)] tabular-nums">
            {blockLabel ? `${blockLabel} · ` : ''}block {blockNumber.toLocaleString('en-US')}
          </span>
        )}
      </div>

      {/* Row 2: 4px equivalence bar with per-bucket ticks */}
      <div
        className="mt-3 grid h-1 w-full gap-px bg-[var(--surface-3)]"
        style={{ gridTemplateColumns: `repeat(${tickArr.length}, minmax(0, 1fr))` }}
        aria-hidden="true"
      >
        {tickArr.map((ok, i) => (
          <div
            key={i}
            className={
              ok
                ? exhaustive
                  ? 'bg-[var(--pass)]'
                  : 'bg-[var(--warn)]'
                : 'bg-[var(--fail)]'
            }
          />
        ))}
      </div>

      {/* Row 3: both bit strings in mono, horizontally scrollable with fade edge */}
      <div className="scroll-fade-x mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 overflow-x-auto pb-1 font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink-soft)] tabular-nums">
        <span className="shrink-0">
          ours <span className="text-[var(--ink)]">{oursBits}</span>
        </span>
        {chainBits && (
          <span className="shrink-0">
            chain eval() <span className="text-[var(--ink)]">{chainBits}</span>
          </span>
        )}
        <span className={`shrink-0 ${passed ? 'text-[var(--pass)]' : 'text-[var(--fail)]'}`}>
          {passed
            ? chainBits
              ? 'identical'
              : exhaustive
                ? 'truth table exact'
                : 'sampled vectors match'
            : firstFailingRow
              ? `mismatch at row ${firstFailingRow.row} (expected ${firstFailingRow.expected}, got ${firstFailingRow.got})`
              : 'mismatch'}
        </span>
      </div>
    </div>
  );
}
