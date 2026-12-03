'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '@/components/providers/AppProvider';

type NumeralProps = {
  value: number | string;
  /**
   * Binding constraint (Gate 9): `live` may ONLY be true for the minimisation counter
   * and run clock. All verified outputs, row counts, savings, fees, block numbers, and
   * hashes MUST pass live={false} (default) so they render final on first paint.
   */
  live?: boolean;
  className?: string;
  suffix?: string;
};

export function Numeral({ value, live = false, className = '', suffix = '' }: NumeralProps) {
  const { resolvedReducedMotion } = useApp();
  const numericTarget = typeof value === 'number' ? value : null;
  const [displayed, setDisplayed] = useState<number | string>(value);
  const prevRef = useRef<number>(numericTarget ?? 0);

  useEffect(() => {
    if (!live || resolvedReducedMotion || numericTarget === null) {
      setDisplayed(value);
      if (numericTarget !== null) prevRef.current = numericTarget;
      return;
    }

    const from = prevRef.current;
    const to = numericTarget;
    if (from === to) {
      setDisplayed(to);
      return;
    }

    const start = performance.now();
    const dur = 240;
    let rafId = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayed(Math.round(from + (to - from) * eased));
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevRef.current = to;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, live, resolvedReducedMotion, numericTarget]);

  const formatted =
    typeof displayed === 'number' ? displayed.toLocaleString('en-US') : displayed;

  return (
    <span className={`font-[family-name:var(--font-mono)] tabular-nums ${className}`}>
      {formatted}
      {suffix}
    </span>
  );
}
