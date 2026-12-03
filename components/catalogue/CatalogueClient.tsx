'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { formatEther } from 'viem';
import { motion } from 'motion/react';
import { GateGraph } from '@/components/graph/GateGraph';
import { Numeral } from '@/components/ui/Numeral';
import { IconArrowLeft, IconArrowRight, IconClose, IconExpand } from '@/components/ui/Icons';
import { formatLabelHuman } from '@/lib/engine/tap02';
import { useApp } from '@/components/providers/AppProvider';

export type SpecimenItem = {
  slug: string;
  sha: string;
  copies: number;
  gates: number;
  nIn: number;
  nOut: number;
  nState: number;
  label: string;
  cpu: string;
  id: number;
  netlistHex: string;
  minimalGates: number;
  minimalExample: string;
  minimalSlug: string;
  savingGates: number;
};

type FilterKey = 'all' | 'savings' | 'arithmetic' | 'logic' | 'sequential' | 'opaque';

function matchesFilter(s: SpecimenItem, filter: FilterKey): boolean {
  if (filter === 'all') return true;
  if (filter === 'savings') return s.savingGates > 0;
  if (filter === 'arithmetic') return s.label.startsWith('ADDER_') || s.label.startsWith('CMP');
  if (filter === 'sequential') return s.label === 'sequential' || s.nState > 0;
  if (filter === 'opaque') return s.label.startsWith('MULTI_') || s.label.startsWith('OPAQUE');
  // logic
  return (
    !s.label.startsWith('ADDER_') &&
    !s.label.startsWith('CMP') &&
    s.label !== 'sequential' &&
    !s.label.startsWith('MULTI_') &&
    !s.label.startsWith('OPAQUE')
  );
}

export function CatalogueClient({
  meta,
  specimens,
  transistorUnitPriceWei,
  priceBlockNumber,
}: {
  meta: {
    processors: number;
    totalCircuits: number;
    sampledCircuits: number;
    distinctNetlists: number;
    snapshotDate: string;
    snapshotBlock: number;
  };
  specimens: SpecimenItem[];
  transistorUnitPriceWei: string | null;
  priceBlockNumber: number | null;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { resolvedReducedMotion } = useApp();

  const viewParam = searchParams.get('view') === 'table' ? 'table' : 'gallery';
  const filterParam = (searchParams.get('filter') as FilterKey) || 'all';
  const [view, setView] = useState<'gallery' | 'table'>(viewParam);
  const [filter, setFilter] = useState<FilterKey>(filterParam);

  // Focus mode state (z-[70], 560ms expand from originating card, Escape returns focus to card)
  const [focusIndex, setFocusIndex] = useState<number | null>(null);
  const [originRect, setOriginRect] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const cardRefs = useRef<Record<string, HTMLElement | null>>({});
  const lastTriggerSlugRef = useRef<string | null>(null);

  useEffect(() => {
    setView(viewParam);
  }, [viewParam]);

  useEffect(() => {
    setFilter(filterParam);
  }, [filterParam]);

  const setQuery = (nextView: 'gallery' | 'table', nextFilter: FilterKey) => {
    const params = new URLSearchParams();
    if (nextView === 'table') params.set('view', 'table');
    if (nextFilter !== 'all') params.set('filter', nextFilter);
    const qs = params.toString();
    router.replace(qs ? `/catalogue?${qs}` : '/catalogue', { scroll: false });
  };

  // Lead specimens: top 3 by gate saving (fallback to copies)
  const leadSpecimens = useMemo(() => {
    return [...specimens]
      .sort((a, b) => b.savingGates - a.savingGates || b.copies - a.copies)
      .slice(0, 3);
  }, [specimens]);

  const leadSlugs = useMemo(() => new Set(leadSpecimens.map((s) => s.slug)), [leadSpecimens]);

  // All cards stay mounted in the un-virtualised grid so origin rect is always measurable
  const filteredSpecimens = useMemo(() => {
    return specimens.filter((s) => matchesFilter(s, filter));
  }, [specimens, filter]);

  const gridSpecimens = useMemo(() => {
    if (filter !== 'all') return filteredSpecimens;
    return filteredSpecimens.filter((s) => !leadSlugs.has(s.slug));
  }, [filteredSpecimens, filter, leadSlugs]);

  const filterCounts = useMemo(() => {
    const keys: FilterKey[] = ['all', 'savings', 'arithmetic', 'logic', 'sequential', 'opaque'];
    return keys.map((k) => ({
      key: k,
      label:
        k === 'all'
          ? 'All'
          : k === 'savings'
            ? 'With savings'
            : k.charAt(0).toUpperCase() + k.slice(1),
      count: specimens.filter((s) => matchesFilter(s, k)).length,
    }));
  }, [specimens]);

  const navigateWithMorph = (slug: string, el: HTMLElement | null) => {
    if (!resolvedReducedMotion && el) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        try {
          sessionStorage.setItem(
            'terse.morphOrigin',
            JSON.stringify({
              slug,
              left: rect.left,
              top: rect.top,
              width: rect.width,
              height: rect.height,
            })
          );
        } catch {
          // ignore
        }
      }
    }
    router.push(`/catalogue/${slug}`);
  };

  const openFocusMode = (slug: string, el: HTMLElement | null) => {
    const idx = specimens.findIndex((s) => s.slug === slug);
    if (idx === -1) return;
    lastTriggerSlugRef.current = slug;
    if (el) {
      const r = el.getBoundingClientRect();
      setOriginRect({ left: r.left, top: r.top, width: r.width, height: r.height });
    } else {
      setOriginRect(null);
    }
    setFocusIndex(idx);
  };

  const closeFocusMode = () => {
    const returnSlug = lastTriggerSlugRef.current;
    setFocusIndex(null);
    if (returnSlug && cardRefs.current[returnSlug]) {
      requestAnimationFrame(() => {
        cardRefs.current[returnSlug]?.focus();
      });
    }
  };

  useEffect(() => {
    if (focusIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeFocusMode();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setFocusIndex((i) => (i === null ? 0 : (i + 1) % specimens.length));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setFocusIndex((i) => (i === null ? 0 : (i - 1 + specimens.length) % specimens.length));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusIndex, specimens.length]);

  const focusedSpecimen = focusIndex !== null ? specimens[focusIndex] : null;
  const filmstripItems = useMemo(() => {
    if (focusIndex === null) return [];
    const out: { item: SpecimenItem; idx: number }[] = [];
    for (let offset = -2; offset <= 3; offset++) {
      const idx = (focusIndex + offset + specimens.length) % specimens.length;
      out.push({ item: specimens[idx], idx });
    }
    return out;
  }, [focusIndex, specimens]);

  const formatSavingOkb = (gatesSaved: number) => {
    if (!transistorUnitPriceWei || gatesSaved <= 0) return null;
    const wei = BigInt(gatesSaved) * BigInt(transistorUnitPriceWei);
    return `${Number(formatEther(wei)).toFixed(5)} OKB`;
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <header className="border-b border-[var(--line)] pb-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
              Snapshot · {meta.snapshotDate} · block {meta.snapshotBlock.toLocaleString('en-US')}
            </p>
            <h1 className="mt-2 font-[family-name:var(--font-display)] text-[32px] leading-[1.06] tracking-[-0.02em] md:text-[44px]">
              What the ecosystem contains
            </h1>
            <p className="mt-2 font-[family-name:var(--font-mono)] text-[13px] text-[var(--ink-soft)] tabular-nums">
              {meta.distinctNetlists} distinct netlists across{' '}
              {meta.sampledCircuits.toLocaleString('en-US')} sampled circuits (
              {meta.processors} processors, {meta.totalCircuits.toLocaleString('en-US')} total)
            </p>
          </div>

          {/* View toggle */}
          <div className="inline-flex rounded-[2px] border border-[var(--line-strong)] bg-[var(--surface)] p-0.5 font-[family-name:var(--font-mono)] text-[12px]">
            <button
              type="button"
              aria-pressed={view === 'gallery'}
              onClick={() => {
                setView('gallery');
                setQuery('gallery', filter);
              }}
              className={`h-9 rounded-[2px] px-3 transition-colors duration-[120ms] ${
                view === 'gallery'
                  ? 'bg-[var(--surface-3)] text-[var(--ink)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              Gallery
            </button>
            <button
              type="button"
              aria-pressed={view === 'table'}
              onClick={() => {
                setView('table');
                setQuery('table', filter);
              }}
              className={`h-9 rounded-[2px] px-3 transition-colors duration-[120ms] ${
                view === 'table'
                  ? 'bg-[var(--surface-3)] text-[var(--ink)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              Table
            </button>
          </div>
        </div>

        {/* Single-line filter chips with counts */}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          {filterCounts.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={filter === f.key}
              onClick={() => {
                setFilter(f.key);
                setQuery(view, f.key);
              }}
              className={`inline-flex h-9 items-center gap-2 rounded-[2px] border px-3 font-[family-name:var(--font-mono)] text-[12px] transition-colors duration-[120ms] ${
                filter === f.key
                  ? 'border-[var(--ink-soft)] bg-[var(--surface-2)] text-[var(--ink)]'
                  : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink-muted)] hover:border-[var(--line-strong)] hover:text-[var(--ink-soft)]'
              }`}
            >
              <span>{f.label}</span>
              <span className="text-[11px] opacity-75">{f.count}</span>
            </button>
          ))}
        </div>
      </header>

      {filteredSpecimens.length === 0 ? (
        <div className="rounded-[2px] border border-[var(--line)] bg-[var(--surface)] p-8 text-center">
          <p className="text-[16px] text-[var(--ink-soft)]">No netlists match those filters.</p>
          <button
            type="button"
            onClick={() => {
              setFilter('all');
              setQuery(view, 'all');
            }}
            className="mt-4 inline-flex h-10 items-center rounded-[2px] border border-[var(--line-strong)] px-4 text-[13px] text-[var(--ink)]"
          >
            Clear filters
          </button>
        </div>
      ) : view === 'table' ? (
        <div className="overflow-x-auto rounded-[2px] border border-[var(--line)] bg-[var(--surface)]">
          <table className="w-full border-collapse [&_th]:h-10 [&_th]:border-b [&_th]:border-[var(--line-strong)] [&_th]:px-4 [&_th]:text-left [&_td]:h-12 [&_td]:border-b [&_td]:border-[var(--line)] [&_td]:px-4 [&_td]:text-left">
            <thead>
              <tr className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.1em] text-[var(--ink-muted)]">
                <th>Function</th>
                <th>I/O</th>
                <th>Gates</th>
                <th>Minimal</th>
                <th>Copies</th>
                <th>Example</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filteredSpecimens.map((s) => (
                <tr
                  key={s.slug}
                  className="hover:bg-[var(--surface-2)]/60 transition-colors duration-[120ms]"
                >
                  <td className="text-[14px] text-[var(--ink)]">
                    <button
                      type="button"
                      ref={(el) => {
                        cardRefs.current[s.slug] = el;
                      }}
                      onClick={(e) => navigateWithMorph(s.slug, e.currentTarget)}
                      className="text-left font-medium hover:underline focus-visible:outline-2 focus-visible:outline-[var(--ink)]"
                    >
                      {formatLabelHuman(s.label)}
                    </button>
                  </td>
                  <td className="font-[family-name:var(--font-mono)] text-[13px] text-[var(--ink-soft)] tabular-nums">
                    {s.nIn}→{s.nOut}
                  </td>
                  <td>
                    <Numeral value={s.gates} className="text-[13px]" />
                  </td>
                  <td className="font-[family-name:var(--font-mono)] text-[13px] tabular-nums">
                    {s.savingGates > 0 ? (
                      <span className="text-[var(--pass)]">
                        {s.minimalGates} (−{s.savingGates})
                      </span>
                    ) : (
                      <span className="text-[var(--ink-muted)]">{s.minimalGates}</span>
                    )}
                  </td>
                  <td>
                    <Numeral value={s.copies} className="text-[13px] text-[var(--ink-soft)]" />
                  </td>
                  <td className="font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink-muted)]">
                    {s.cpu.slice(0, 8)}…:{s.id}
                  </td>
                  <td className="text-right">
                    <button
                      type="button"
                      onClick={(e) => openFocusMode(s.slug, e.currentTarget)}
                      aria-label={`Focus view for ${formatLabelHuman(s.label)}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-[2px] border border-[var(--line)] text-[var(--ink-soft)] hover:border-[var(--line-strong)] hover:text-[var(--ink)]"
                    >
                      <IconExpand size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-10">
          {/* Lead specimens (top 3 by gate saving) */}
          {filter === 'all' && (
            <section aria-label="Lead specimens">
              <p className="mb-3 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                Lead specimens · largest measured gate savings
              </p>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {leadSpecimens.map((s) => {
                  const okbSave = formatSavingOkb(s.savingGates);
                  return (
                    <article
                      key={s.slug}
                      className="group relative flex flex-col justify-between rounded-[2px] border border-[var(--line-strong)] bg-[var(--surface)] p-4 transition-colors duration-[120ms] hover:border-[var(--ink-soft)]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.1em] text-[var(--ink-muted)]">
                            {s.nIn}→{s.nOut} · {s.copies} copies
                          </p>
                          <h2 className="mt-1 font-[family-name:var(--font-display)] text-[18px] text-[var(--ink)]">
                            {formatLabelHuman(s.label)}
                          </h2>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => openFocusMode(s.slug, e.currentTarget)}
                          aria-label={`Expand ${formatLabelHuman(s.label)}`}
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[2px] border border-[var(--line)] text-[var(--ink-soft)] hover:border-[var(--line-strong)] hover:text-[var(--ink)]"
                        >
                          <IconExpand size={16} />
                        </button>
                      </div>

                      <div className="mt-3">
                        <GateGraph
                          netlistHex={s.netlistHex}
                          nIn={s.nIn}
                          nOut={s.nOut}
                          heightClass="h-[140px]"
                          interactive={false}
                          maxRenderGates={40}
                        />
                      </div>

                      <div className="mt-4 flex items-end justify-between gap-2 border-t border-[var(--line)] pt-3">
                        <div>
                          <div className="font-[family-name:var(--font-mono)] text-[20px] text-[var(--ink)] tabular-nums">
                            {s.gates} <span className="text-[12px] text-[var(--ink-muted)]">gates</span>
                          </div>
                          {s.savingGates > 0 && (
                            <div className="font-[family-name:var(--font-mono)] text-[12px] text-[var(--pass)] tabular-nums">
                              minimal {s.minimalGates} (saves {s.savingGates}
                              {okbSave ? ` · ${okbSave}` : ''})
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          ref={(el) => {
                            cardRefs.current[s.slug] = el;
                          }}
                          onClick={(e) => navigateWithMorph(s.slug, e.currentTarget.closest('article'))}
                          className="inline-flex h-9 items-center rounded-[2px] border border-[var(--line-strong)] px-3 font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink)] hover:border-[var(--ink-soft)]"
                        >
                          Inspect
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* Un-virtualised full grid: all cards stay mounted in DOM */}
          <section aria-label="All specimens">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {gridSpecimens.map((s) => (
                <article
                  key={s.slug}
                  className="flex flex-col justify-between rounded-[2px] border border-[var(--line)] bg-[var(--surface)] p-4 transition-colors duration-[120ms] hover:border-[var(--line-strong)]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-muted)] tabular-nums">
                        {s.nIn}→{s.nOut} · {s.copies}×
                      </p>
                      <h3 className="mt-1 truncate font-[family-name:var(--font-display)] text-[15px] text-[var(--ink)]">
                        {formatLabelHuman(s.label)}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => openFocusMode(s.slug, e.currentTarget.closest('article'))}
                      aria-label={`Focus mode for ${formatLabelHuman(s.label)}`}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] border border-[var(--line)] text-[var(--ink-muted)] hover:border-[var(--line-strong)] hover:text-[var(--ink)]"
                    >
                      <IconExpand size={16} />
                    </button>
                  </div>

                  <div className="mt-3 flex items-baseline justify-between font-[family-name:var(--font-mono)]">
                    <span className="text-[18px] text-[var(--ink)] tabular-nums">
                      {s.gates} <span className="text-[11px] text-[var(--ink-muted)]">gates</span>
                    </span>
                    {s.savingGates > 0 && (
                      <span className="text-[11px] text-[var(--pass)] tabular-nums">
                        −{s.savingGates}
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-[var(--line)] pt-2.5">
                    <span className="font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-muted)]">
                      {s.cpu.slice(0, 6)}…:{s.id}
                    </span>
                    <button
                      type="button"
                      ref={(el) => {
                        cardRefs.current[s.slug] = el;
                      }}
                      onClick={(e) => navigateWithMorph(s.slug, e.currentTarget.closest('article'))}
                      className="font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink-soft)] underline hover:text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--ink)]"
                    >
                      Open
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}

      {priceBlockNumber !== null && (
        <p className="font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-muted)] tabular-nums">
          Live transistor unit price read at block {priceBlockNumber.toLocaleString('en-US')}.
        </p>
      )}

      {/* Cinematic Focus Mode (z-[70], 560ms expand from card) */}
      {focusedSpecimen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Specimen focus: ${formatLabelHuman(focusedSpecimen.label)}`}
          className="fixed inset-0 z-[70] flex flex-col justify-between bg-[var(--bg)]/96 p-4 md:p-8"
        >
          <div className="flex items-center justify-between">
            <div className="font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink-muted)] tabular-nums">
              {(focusIndex ?? 0) + 1} / {specimens.length} · {focusedSpecimen.cpu}:{focusedSpecimen.id}
            </div>
            <button
              type="button"
              onClick={closeFocusMode}
              className="inline-flex h-11 items-center gap-2 rounded-[2px] border border-[var(--line-strong)] bg-[var(--surface)] px-4 font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink)] hover:border-[var(--ink-soft)]"
            >
              <IconClose size={16} />
              <span>Close</span>
            </button>
          </div>

          <motion.div
            key={focusedSpecimen.slug}
            initial={
              resolvedReducedMotion
                ? false
                : originRect
                  ? { opacity: 0, scale: 0.98 }
                  : { opacity: 0, scale: 0.98 }
            }
            animate={{ opacity: 1, scale: 1 }}
            transition={
              resolvedReducedMotion
                ? { duration: 0 }
                : { duration: 0.56, ease: [0.16, 1, 0.3, 1] }
            }
            className="relative my-4 flex min-h-[60dvh] flex-1 flex-col justify-between rounded-[2px] border border-[var(--line-strong)] bg-[var(--surface)] p-4"
          >
            <div className="flex-1">
              <GateGraph
                netlistHex={focusedSpecimen.netlistHex}
                nIn={focusedSpecimen.nIn}
                nOut={focusedSpecimen.nOut}
                heightClass="h-[48dvh]"
                interactive
                maxRenderGates={160}
              />
            </div>

            <div className="mt-4 flex flex-wrap items-end justify-between gap-4 border-t border-[var(--line)] pt-4">
              <div>
                <p className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                  {focusedSpecimen.label} · {focusedSpecimen.nIn}→{focusedSpecimen.nOut}
                </p>
                <h2 className="mt-1 font-[family-name:var(--font-display)] text-[24px]">
                  {formatLabelHuman(focusedSpecimen.label)} — {focusedSpecimen.gates} gates
                </h2>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-label="Previous specimen"
                  onClick={() =>
                    setFocusIndex((i) =>
                      i === null ? 0 : (i - 1 + specimens.length) % specimens.length
                    )
                  }
                  className="inline-flex h-11 w-11 items-center justify-center rounded-[2px] border border-[var(--line-strong)] text-[var(--ink)] hover:border-[var(--ink-soft)]"
                >
                  <IconArrowLeft size={16} />
                </button>
                <button
                  type="button"
                  aria-label="Next specimen"
                  onClick={() =>
                    setFocusIndex((i) => (i === null ? 0 : (i + 1) % specimens.length))
                  }
                  className="inline-flex h-11 w-11 items-center justify-center rounded-[2px] border border-[var(--line-strong)] text-[var(--ink)] hover:border-[var(--ink-soft)]"
                >
                  <IconArrowRight size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const slug = focusedSpecimen.slug;
                    setFocusIndex(null);
                    router.push(`/catalogue/${slug}`);
                  }}
                  className="inline-flex h-11 items-center rounded-[2px] bg-[var(--ink)] px-4 text-[13px] font-medium text-[var(--bg)]"
                >
                  Open detail
                </button>
              </div>
            </div>
          </motion.div>

          {/* 6-item filmstrip */}
          <div className="grid h-20 grid-cols-6 gap-2">
            {filmstripItems.map(({ item, idx }) => {
              const active = idx === focusIndex;
              return (
                <button
                  key={item.slug}
                  type="button"
                  onClick={() => setFocusIndex(idx)}
                  className={`flex flex-col justify-between rounded-[2px] border p-2 text-left transition-colors duration-[320ms] ${
                    active
                      ? 'border-[var(--ink)] bg-[var(--surface-2)]'
                      : 'border-[var(--line)] bg-[var(--surface)] opacity-75 hover:opacity-100'
                  }`}
                >
                  <span className="truncate font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink)]">
                    {formatLabelHuman(item.label)}
                  </span>
                  <span className="font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-muted)] tabular-nums">
                    {item.gates}g · {item.nIn}→{item.nOut}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
