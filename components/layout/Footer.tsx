'use client';

import React from 'react';
import Link from 'next/link';
import { useApp } from '@/components/providers/AppProvider';
import { FACTORY_ADDRESS, MARKET_ADDRESS } from '@/lib/chain/client';

export function Footer() {
  const { resolvedReducedMotion, toggleReducedMotion } = useApp();

  return (
    <footer className="relative z-10 border-t border-[var(--line)] bg-[var(--surface)] pb-20 md:pb-8">
      <div className="mx-auto w-full max-w-[1360px] px-4 py-10 md:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-[2fr_1fr_1fr]">
          {/* Brand block */}
          <div>
            <Link href="/" aria-label="Terse, home" className="inline-flex items-center">
              <img
                src="/brand/logo-64.png"
                srcSet="/brand/logo-64.png 2x, /brand/logo-96.png 3x"
                width={35}
                height={32}
                alt=""
                className="h-8 w-auto max-w-[140px] object-contain"
                decoding="async"
              />
            </Link>
            <p className="mt-3 max-w-[48ch] text-[14px] leading-[1.5] text-[var(--ink-soft)]">
              A circuit with twice the gates it needs costs twice as much to ship. Terse finds the
              smaller one.
            </p>
            <p className="mt-2 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.1em] text-[var(--ink-muted)]">
              Terse · MIT Licence · X Layer TapeOut Accelerate
            </p>
          </div>

          {/* Navigation links */}
          <div>
            <p className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
              Instruments
            </p>
            <ul className="mt-3 space-y-2 text-[14px] text-[var(--ink-soft)]">
              <li>
                <Link href="/" className="hover:text-[var(--ink)]">
                  Arena
                </Link>
              </li>
              <li>
                <Link href="/catalogue" className="hover:text-[var(--ink)]">
                  Catalogue
                </Link>
              </li>
              <li>
                <Link href="/verify" className="hover:text-[var(--ink)]">
                  Verify
                </Link>
              </li>
              <li>
                <Link href="/method" className="hover:text-[var(--ink)]">
                  Method &amp; disclosures
                </Link>
              </li>
            </ul>
          </div>

          {/* Chain facts */}
          <div>
            <p className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
              Chain facts (X Layer 196)
            </p>
            <dl className="mt-3 space-y-1.5 font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink-soft)] tabular-nums">
              <div>
                <dt className="inline text-[var(--ink-muted)]">Factory </dt>
                <dd className="inline break-all">
                  {FACTORY_ADDRESS.slice(0, 10)}…{FACTORY_ADDRESS.slice(-6)}
                </dd>
              </div>
              <div>
                <dt className="inline text-[var(--ink-muted)]">Market </dt>
                <dd className="inline break-all">
                  {MARKET_ADDRESS.slice(0, 10)}…{MARKET_ADDRESS.slice(-6)}
                </dd>
              </div>
              <div>
                <dt className="inline text-[var(--ink-muted)]">Census snapshot </dt>
                <dd className="inline">2026-12-01 · block 77,348,110</dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-4 border-t border-[var(--line)] pt-6 sm:flex-row sm:items-center">
          <p className="font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink-muted)]">
            Read-only against mainnet except the tape-out action.
          </p>

          <button
            type="button"
            role="switch"
            aria-checked={resolvedReducedMotion}
            onClick={toggleReducedMotion}
            className="inline-flex h-10 items-center gap-3 rounded-[2px] border border-[var(--line)] bg-[var(--surface-2)] px-3 font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink-soft)] transition-colors duration-[120ms] hover:border-[var(--line-strong)] hover:text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]"
          >
            <span>Reduce motion</span>
            <span
              className={`inline-block h-2.5 w-2.5 rounded-full ${
                resolvedReducedMotion ? 'bg-[var(--ink)]' : 'bg-[var(--ink-muted)]/40'
              }`}
              aria-hidden="true"
            />
            <span className="text-[var(--ink)]">{resolvedReducedMotion ? 'On' : 'Off'}</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
