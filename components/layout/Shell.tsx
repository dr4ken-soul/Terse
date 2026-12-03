'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useApp } from '@/components/providers/AppProvider';
import { IconArena, IconLibrary, IconMethod, IconVerify } from '@/components/ui/Icons';

function dotColorClass(status: string): string {
  if (status === 'proposing' || status === 'minimising') return 'bg-[var(--warn)]';
  if (status === 'done') return 'bg-[var(--pass)]';
  if (status === 'failed') return 'bg-[var(--fail)]';
  return 'bg-[var(--ink-muted)]';
}

function statusWord(status: string): string {
  if (status === 'proposing') return 'proposing';
  if (status === 'minimising') return 'minimising';
  if (status === 'done') return 'done';
  if (status === 'failed') return 'failed';
  return 'idle';
}

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    walletState,
    walletAddress,
    connect,
    disconnect,
    agentLanes,
    isOnline,
  } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const allIdle = agentLanes.every((l) => l.status === 'idle');

  const navItems = [
    { href: '/', label: 'Arena', icon: IconArena, active: pathname === '/' || pathname.startsWith('/r/') },
    { href: '/catalogue', label: 'Library', icon: IconLibrary, active: pathname.startsWith('/catalogue') },
    { href: '/verify', label: 'Verify', icon: IconVerify, active: pathname.startsWith('/verify') },
    { href: '/method', label: 'Method', icon: IconMethod, active: pathname.startsWith('/method') },
  ];

  const truncatedAddress = walletAddress
    ? `${walletAddress.slice(0, 6)}…${walletAddress.slice(-4)}`
    : '';

  const copyAddr = async () => {
    if (!walletAddress) return;
    await navigator.clipboard.writeText(walletAddress);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="relative z-10 flex min-h-dvh flex-col">
      {/* Desktop & Mobile Top Header */}
      <header className="fixed inset-x-0 top-0 z-40 h-14 border-b border-[var(--line)] bg-[var(--bg)]/85 backdrop-blur-md">
        <div className="mx-auto flex h-full w-full max-w-[1360px] items-center justify-between gap-4 px-4 md:px-6 lg:px-8">
          {/* Supplied raster logo alone, h-8 (32px), no adjacent wordmark */}
          <Link href="/" aria-label="Terse, home" className="flex shrink-0 items-center">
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

          {/* Desktop Agent Status Strip */}
          <div
            className="hidden items-center gap-4 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.1em] text-[var(--ink-muted)] lg:flex"
            aria-live="polite"
          >
            {allIdle ? (
              <span className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--ink-muted)]" aria-hidden="true" />
                <span>3 agents idle</span>
              </span>
            ) : (
              agentLanes.map((lane) => (
                <span key={lane.id} className="flex items-center gap-1.5">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${dotColorClass(lane.status)}`}
                    aria-hidden="true"
                  />
                  <span className="text-[var(--ink-soft)]">{lane.shortName}</span>
                  <span>{statusWord(lane.status)}</span>
                </span>
              ))
            )}
          </div>

          {/* Nav + Single Wallet Control */}
          <div className="flex items-center gap-6">
            <nav aria-label="Primary" className="hidden items-center gap-6 md:flex">
              {navItems.slice(1).map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={item.active ? 'page' : undefined}
                  className={`text-[14px] transition-colors duration-[120ms] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] ${
                    item.active
                      ? 'text-[var(--ink)] underline decoration-[var(--line-strong)] underline-offset-8'
                      : 'text-[var(--ink-soft)] hover:text-[var(--ink)]'
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>

            <div className="relative">
              {walletState === 'connected' && walletAddress ? (
                <>
                  <button
                    type="button"
                    aria-label={`Wallet connected, ${walletAddress}`}
                    aria-expanded={menuOpen}
                    onClick={() => setMenuOpen((o) => !o)}
                    className="inline-flex h-9 items-center gap-2 rounded-[2px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink)] transition-colors duration-[120ms] hover:border-[var(--ink-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--pass)]" aria-hidden="true" />
                    <span>{truncatedAddress}</span>
                  </button>
                  {menuOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 mt-1 w-44 rounded-[2px] border border-[var(--line-strong)] bg-[var(--surface-2)] py-1 z-50"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          copyAddr();
                          setMenuOpen(false);
                        }}
                        className="block w-full px-3 py-2 text-left font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink-soft)] hover:bg-[var(--surface-3)] hover:text-[var(--ink)]"
                      >
                        {copied ? 'Copied' : 'Copy address'}
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          disconnect();
                          setMenuOpen(false);
                        }}
                        className="block w-full px-3 py-2 text-left font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink-soft)] hover:bg-[var(--surface-3)] hover:text-[var(--ink)]"
                      >
                        Disconnect
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  onClick={connect}
                  disabled={walletState === 'connecting'}
                  className="inline-flex h-9 items-center justify-center rounded-[2px] border border-[var(--line-strong)] px-3 text-[13px] text-[var(--ink)] transition-colors duration-[120ms] hover:border-[var(--ink-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]"
                >
                  {walletState === 'connecting' ? 'Connecting…' : 'Connect wallet'}
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Persistent offline banner */}
      {!isOnline && (
        <div
          role="status"
          className="fixed inset-x-0 top-14 z-30 border-b border-[color-mix(in_srgb,var(--warn)_40%,transparent)] bg-[var(--surface-2)] px-4 py-2 text-center font-[family-name:var(--font-mono)] text-[12px] text-[var(--warn)]"
        >
          You are offline. Chain reads will fail.
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 pt-20 pb-24 md:px-6 md:pb-16 lg:px-8">
        {children}
      </main>

      {/* Mobile Bottom Task Bar (< md) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid h-16 grid-cols-4 border-t border-[var(--line)] bg-[var(--bg)]/95 pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={item.active ? 'page' : undefined}
              className={`relative flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-1 text-[11px] transition-colors duration-[120ms] ${
                item.active ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)]'
              }`}
            >
              {item.active && (
                <span className="absolute inset-x-3 top-0 h-[2px] bg-[var(--ink)]" aria-hidden="true" />
              )}
              <Icon size={20} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
