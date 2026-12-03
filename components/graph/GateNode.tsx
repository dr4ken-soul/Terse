'use client';

import React from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { motion } from 'motion/react';
import { useApp } from '@/components/providers/AppProvider';

export type GateNodeData = {
  kind: 'const' | 'in' | 'nand' | 'latch' | 'out';
  label: string;
  wire: number;
  eliminated?: boolean;
  staggerIndex?: number;
};

export function GateNode({ data }: NodeProps) {
  const d = data as unknown as GateNodeData;
  const { resolvedReducedMotion } = useApp();

  const isEliminated = Boolean(d.eliminated);
  const delay = resolvedReducedMotion
    ? 0
    : Math.min(40, d.staggerIndex ?? 0) * 0.008;

  const borderClass =
    d.kind === 'out'
      ? 'border-[var(--pass)]/60 bg-[var(--surface-2)] text-[var(--ink)]'
      : d.kind === 'in' || d.kind === 'const'
        ? 'border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink-soft)]'
        : d.kind === 'latch'
          ? 'border-[var(--warn)]/60 bg-[var(--surface-2)] text-[var(--warn)]'
          : 'border-[var(--line)] bg-[var(--surface-2)] text-[var(--ink)]';

  return (
    <motion.div
      initial={false}
      animate={
        isEliminated && !resolvedReducedMotion
          ? { scale: 0.92, opacity: 0 }
          : { scale: 1, opacity: isEliminated ? 0 : 1 }
      }
      transition={
        resolvedReducedMotion
          ? { duration: 0 }
          : { duration: 0.56, delay, ease: [0.65, 0, 0.35, 1] }
      }
      className={`relative flex h-7 min-w-[54px] items-center justify-center rounded-[2px] border px-2 font-[family-name:var(--font-mono)] text-[11px] tracking-[0.06em] ${borderClass}`}
    >
      {d.kind !== 'in' && d.kind !== 'const' && (
        <Handle
          type="target"
          position={Position.Left}
          className="!h-1.5 !w-1.5 !rounded-none !border-0 !bg-[var(--ink-muted)]"
        />
      )}
      <span>{d.label}</span>
      <Handle
        type="source"
        position={Position.Right}
        className="!h-1.5 !w-1.5 !rounded-none !border-0 !bg-[var(--ink-soft)]"
      />
    </motion.div>
  );
}
