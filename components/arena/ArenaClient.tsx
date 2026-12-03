'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { formatEther } from 'viem';
import { motion } from 'motion/react';
import { useApp } from '@/components/providers/AppProvider';
import { GateGraph } from '@/components/graph/GateGraph';
import { EquivalenceStrip } from '@/components/ui/EquivalenceStrip';
import { Numeral } from '@/components/ui/Numeral';
import { TapeOutDialog } from '@/components/ui/TapeOutDialog';
import { IconArrowRight, IconCheck, IconClose, IconCopy } from '@/components/ui/Icons';
import { EXAMPLE_SPECS, parseSpec } from '@/lib/engine/spec';
import { CandidateResult, LaneId } from '@/lib/agents/types';
import { RunEvent, RunMode } from '@/lib/agents/runner';

export type HeroData = {
  deployed:
    | {
        available: true;
        cpu: string;
        id: number;
        gates: number;
        nIn: number;
        nOut: number;
        blockNumber: number;
        netlistHex: string;
      }
    | { available: false; cpu: string; id: number; errorClass: string };
  minimal:
    | {
        available: true;
        cpu: string;
        id: number;
        gates: number;
        nIn: number;
        nOut: number;
        blockNumber: number;
        netlistHex: string;
      }
    | { available: false; cpu: string; id: number; errorClass: string };
  fees:
    | {
        available: true;
        transistorMintPriceWei: string;
        tapeoutFeeWei: string;
        blockNumber: number;
      }
    | { available: false; errorClass: string };
  gateSaving: number | null;
  okbSavingWei: string | null;
};

type ArenaClientProps = {
  initialHero: HeroData;
  hasGroqKey: boolean;
  initialSpec?: string;
};

type ArenaPhase = 'idle' | 'running' | 'halted' | 'verdict';

const INITIAL_LANES: CandidateResult[] = [
  {
    id: 'a',
    model: 'openai/gpt-oss-120b',
    shortName: 'gpt-oss-120b',
    status: 'idle',
    initialGates: 0,
    gates: 0,
    netlistHex: '0x',
    nIn: 1,
    nOut: 1,
    verifiedRows: 0,
    exhaustive: true,
    passed: false,
  },
  {
    id: 'b',
    model: 'qwen/qwen3.8-27b',
    shortName: 'qwen3.8-27b',
    status: 'idle',
    initialGates: 0,
    gates: 0,
    netlistHex: '0x',
    nIn: 1,
    nOut: 1,
    verifiedRows: 0,
    exhaustive: true,
    passed: false,
  },
  {
    id: 'c',
    model: 'openai/gpt-oss-20b',
    shortName: 'gpt-oss-20b',
    status: 'idle',
    initialGates: 0,
    gates: 0,
    netlistHex: '0x',
    nIn: 1,
    nOut: 1,
    verifiedRows: 0,
    exhaustive: true,
    passed: false,
  },
];

export function ArenaClient({ initialHero, hasGroqKey, initialSpec = '' }: ArenaClientProps) {
  const { resolvedReducedMotion, setAgentLanes, resetAgentLanes } = useApp();

  const [specText, setSpecText] = useState(initialSpec || EXAMPLE_SPECS[0].text);
  const [mode, setMode] = useState<RunMode>(hasGroqKey ? 'groq' : 'deterministic');
  const [phase, setPhase] = useState<ArenaPhase>('idle');
  const [parseError, setParseError] = useState<{ clause: string; message: string } | null>(null);
  const [runError, setRunError] = useState<string | null>(null);

  const [lanes, setLanes] = useState<CandidateResult[]>(INITIAL_LANES);
  const [selectedCandidateId, setSelectedCandidateId] = useState<LaneId | null>(null);
  const [permalinkSlug, setPermalinkSlug] = useState<string | null>(null);
  const [parsedMeta, setParsedMeta] = useState<{
    nIn: number;
    nOut: number;
    rule: string;
    rows: number;
    exhaustive: boolean;
  } | null>(null);

  const [elapsedMs, setElapsedMs] = useState(0);
  const [showFullNetlist, setShowFullNetlist] = useState(false);
  const [copiedNetlist, setCopiedNetlist] = useState(false);
  const [tapeOutOpen, setTapeOutOpen] = useState(false);

  const [entranceReady, setEntranceReady] = useState(false);
  const [heroEliminated, setHeroEliminated] = useState<number[]>([]);

  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Sync header agent status strip
  useEffect(() => {
    setAgentLanes(
      lanes.map((l) => ({
        id: l.id,
        shortName: l.shortName,
        status: l.status,
      }))
    );
  }, [lanes, setAgentLanes]);

  useEffect(() => {
    return () => {
      resetAgentLanes();
    };
  }, [resetAgentLanes]);

  // First-load entrance stagger (once per session) + hero beat 2 signature cut
  useEffect(() => {
    try {
      const seen = sessionStorage.getItem('terse.hero_entered');
      if (!seen && !resolvedReducedMotion) {
        setEntranceReady(true);
        sessionStorage.setItem('terse.hero_entered', '1');
      }
    } catch {
      // ignore
    }
    if (!resolvedReducedMotion) {
      const t = setTimeout(() => {
        setHeroEliminated([2, 5, 9, 14, 18, 23]);
      }, 450);
      return () => clearTimeout(t);
    }
  }, [resolvedReducedMotion]);

  const stopClock = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const startRun = useCallback(
    async (resumeCompleted?: Partial<Record<LaneId, CandidateResult>>) => {
      const localCheck = parseSpec(specText);
      if (!localCheck.ok) {
        setParseError(localCheck.error);
        return;
      }
      setParseError(null);
      setRunError(null);
      setShowFullNetlist(false);

      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      setPhase('running');
      if (!resumeCompleted) {
        setElapsedMs(0);
        setSelectedCandidateId(null);
        setPermalinkSlug(null);
        setLanes(
          INITIAL_LANES.map((l) => ({
            ...l,
            model:
              mode === 'groq'
                ? l.model
                : l.id === 'a'
                  ? 'deterministic/canonical-nand'
                  : l.id === 'b'
                    ? 'deterministic/nand-tree-4'
                    : 'deterministic/factored-sop',
            shortName:
              mode === 'groq'
                ? l.shortName
                : l.id === 'a'
                  ? 'canonical'
                  : l.id === 'b'
                    ? 'nand-tree'
                    : 'factored',
            status: 'proposing',
          }))
        );
      }

      const t0 = Date.now();
      stopClock();
      timerRef.current = setInterval(() => {
        setElapsedMs(Date.now() - t0);
      }, 100);

      try {
        const res = await fetch('/api/run', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: ctrl.signal,
          body: JSON.stringify({
            spec: specText,
            mode,
            completedLanes: resumeCompleted,
          }),
        });

        if (!res.ok) {
          const errJson = (await res.json()) as { error?: { clause: string; message: string } };
          if (errJson.error) setParseError(errJson.error);
          else setRunError('Run failed to start.');
          setPhase('idle');
          stopClock();
          return;
        }

        const reader = res.body?.getReader();
        if (!reader) {
          setRunError('Streaming not supported in this browser.');
          setPhase('halted');
          stopClock();
          return;
        }

        const decoder = new TextDecoder();
        let buffer = '';
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() ?? '';

          for (const frame of frames) {
            const line = frame.trim();
            if (!line.startsWith('data:')) continue;
            const payload = JSON.parse(line.slice(5).trim()) as RunEvent | { type: 'error'; message: string };
            if (payload.type === 'parsed') {
              setParsedMeta(payload.spec);
            } else if (payload.type === 'lane') {
              setLanes((prev) =>
                prev.map((item) => (item.id === payload.lane.id ? payload.lane : item))
              );
            } else if (payload.type === 'ranked') {
              setLanes(payload.candidates);
              setPermalinkSlug(payload.permalinkSlug);
              if (payload.halted) {
                setPhase('halted');
              } else {
                setSelectedCandidateId(payload.winnerId ?? payload.candidates[0]?.id ?? null);
                setPhase('verdict');
              }
            } else if (payload.type === 'error') {
              setRunError(payload.message);
              setPhase('halted');
            }
          }
        }
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') {
          setPhase('idle');
        } else {
          setRunError(err instanceof Error ? err.message : 'Run interrupted.');
          setPhase('halted');
        }
      } finally {
        stopClock();
      }
    },
    [specText, mode, stopClock]
  );

  const handleCancel = () => {
    abortRef.current?.abort();
    stopClock();
    setPhase('idle');
    resetAgentLanes();
  };

  const handleResume = () => {
    const completed: Partial<Record<LaneId, CandidateResult>> = {};
    for (const l of lanes) {
      if (l.status === 'done') completed[l.id] = l;
    }
    startRun(completed);
  };

  const selectedCandidate = useMemo(
    () => lanes.find((l) => l.id === selectedCandidateId) ?? lanes[0],
    [lanes, selectedCandidateId]
  );

  const worstGates = useMemo(() => {
    const done = lanes.filter((l) => l.status === 'done');
    return done.length > 0 ? Math.max(...done.map((l) => l.initialGates || l.gates)) : 0;
  }, [lanes]);

  const staggerProps = (delaySec: number) =>
    entranceReady && !resolvedReducedMotion
      ? {
          initial: { opacity: 0, y: 8 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.2, delay: delaySec, ease: [0.16, 1, 0.3, 1] as const },
        }
      : {};

  const heroOkbText =
    initialHero.okbSavingWei !== null
      ? `${Number(formatEther(BigInt(initialHero.okbSavingWei))).toFixed(5)} OKB`
      : null;

  return (
    <div className="space-y-10">
      {/* Idle Hero */}
      {phase === 'idle' && (
        <section aria-labelledby="arena-hero-title">
          <motion.div {...staggerProps(0)}>
            <h1
              id="arena-hero-title"
              className="max-w-[24ch] font-[family-name:var(--font-display)] text-[32px] leading-[1.06] tracking-[-0.02em] md:text-[44px]"
            >
              Find the smallest correct circuit
            </h1>
          </motion.div>

          {/* Three-beat live artifact strip (140 vs 72) */}
          <motion.div
            {...staggerProps(0.2)}
            className="mt-8 grid grid-cols-1 gap-px border-y border-[var(--line)] bg-[var(--line)] md:grid-cols-3"
          >
            {/* Beat 1: Deployed today (140 gates) */}
            <Link
              href="/catalogue/adder-8bit-cin-140-7701ad"
              className="group flex flex-col justify-between bg-[var(--bg)] p-5 transition-colors duration-[120ms] hover:bg-[var(--surface)]"
            >
              <div className="flex items-center justify-between">
                <span className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                  Deployed today
                </span>
                <span className="font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-muted)]">
                  8-bit adder + cin
                </span>
              </div>
              {initialHero.deployed.available ? (
                <>
                  <div className="mt-4 flex items-baseline gap-2">
                    <Numeral
                      value={initialHero.deployed.gates}
                      className="text-[44px] leading-[1] tracking-[-0.02em] text-[var(--ink)] md:text-[56px]"
                    />
                    <span className="font-[family-name:var(--font-mono)] text-[13px] text-[var(--ink-muted)]">
                      gates
                    </span>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink-muted)] tabular-nums">
                    <span>
                      {initialHero.deployed.cpu.slice(0, 8)}…{initialHero.deployed.cpu.slice(-4)}:
                      {initialHero.deployed.id}
                    </span>
                    <span>block {initialHero.deployed.blockNumber.toLocaleString('en-US')}</span>
                  </div>
                </>
              ) : (
                <div className="mt-4 font-[family-name:var(--font-mono)] text-[13px] text-[var(--fail)]">
                  Unavailable · {initialHero.deployed.errorClass}
                </div>
              )}
            </Link>

            {/* Beat 2: The cut (live gate graph with signature elimination) */}
            <Link
              href="/catalogue/adder-8bit-cin-72-a99841"
              className="flex flex-col justify-between bg-[var(--bg)] p-5 transition-colors duration-[120ms] hover:bg-[var(--surface)]"
            >
              <div className="flex items-center justify-between">
                <span className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                  The cut
                </span>
                <span className="font-[family-name:var(--font-mono)] text-[11px] text-[var(--pass)]">
                  same truth table
                </span>
              </div>
              <div className="mt-3">
                {initialHero.minimal.available ? (
                  <GateGraph
                    netlistHex={initialHero.minimal.netlistHex}
                    nIn={initialHero.minimal.nIn}
                    nOut={initialHero.minimal.nOut}
                    heightClass="h-[112px]"
                    interactive={false}
                    eliminatedIndices={heroEliminated}
                    maxRenderGates={36}
                  />
                ) : (
                  <div className="flex h-[112px] items-center justify-center border border-[var(--line)] bg-[var(--surface)] font-[family-name:var(--font-mono)] text-[12px] text-[var(--fail)]">
                    Unavailable · {initialHero.minimal.errorClass}
                  </div>
                )}
              </div>
              <div className="mt-3 font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink-soft)]">
                Redundant NANDs eliminated
              </div>
            </Link>

            {/* Beat 3: Minimal equivalent (72 gates + OKB saving) */}
            <Link
              href="/catalogue/adder-8bit-cin-72-a99841"
              className="flex flex-col justify-between bg-[var(--bg)] p-5 transition-colors duration-[120ms] hover:bg-[var(--surface)]"
            >
              <div className="flex items-center justify-between">
                <span className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                  Minimal equivalent
                </span>
                {initialHero.gateSaving !== null && (
                  <span className="font-[family-name:var(--font-mono)] text-[12px] text-[var(--pass)] tabular-nums">
                    −{initialHero.gateSaving} gates
                    {heroOkbText ? ` · saves ${heroOkbText}` : ''}
                  </span>
                )}
              </div>
              {initialHero.minimal.available ? (
                <>
                  <div className="mt-4 flex items-baseline gap-2">
                    <Numeral
                      value={initialHero.minimal.gates}
                      className="text-[44px] leading-[1] tracking-[-0.02em] text-[var(--ink)] md:text-[56px]"
                    />
                    <span className="font-[family-name:var(--font-mono)] text-[13px] text-[var(--ink-muted)]">
                      gates
                    </span>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink-muted)] tabular-nums">
                    <span>
                      {initialHero.minimal.cpu.slice(0, 8)}…{initialHero.minimal.cpu.slice(-4)}:
                      {initialHero.minimal.id}
                    </span>
                    <span>block {initialHero.minimal.blockNumber.toLocaleString('en-US')}</span>
                  </div>
                </>
              ) : (
                <div className="mt-4 font-[family-name:var(--font-mono)] text-[13px] text-[var(--fail)]">
                  Unavailable · {initialHero.minimal.errorClass}
                </div>
              )}
            </Link>
          </motion.div>

          {/* Input block */}
          <motion.div {...staggerProps(0.4)} className="mt-10 max-w-[720px]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label
                htmlFor="spec-textarea"
                className="font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.12em] text-[var(--ink-muted)]"
              >
                Describe a rule to begin.
              </label>

              {/* Engine mode switch: Live Groq vs Deterministic baseline */}
              <div className="inline-flex rounded-[2px] border border-[var(--line)] bg-[var(--surface)] p-0.5 font-[family-name:var(--font-mono)] text-[11px]">
                <button
                  type="button"
                  aria-pressed={mode === 'groq'}
                  onClick={() => setMode('groq')}
                  className={`rounded-[2px] px-2.5 py-1 transition-colors duration-[120ms] ${
                    mode === 'groq'
                      ? 'bg-[var(--surface-3)] text-[var(--ink)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink-soft)]'
                  }`}
                >
                  Groq (3 models)
                </button>
                <button
                  type="button"
                  aria-pressed={mode === 'deterministic'}
                  onClick={() => setMode('deterministic')}
                  className={`rounded-[2px] px-2.5 py-1 transition-colors duration-[120ms] ${
                    mode === 'deterministic'
                      ? 'bg-[var(--surface-3)] text-[var(--ink)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink-soft)]'
                  }`}
                >
                  Deterministic
                </button>
              </div>
            </div>

            <textarea
              id="spec-textarea"
              value={specText}
              onChange={(e) => {
                setSpecText(e.target.value);
                if (parseError) setParseError(null);
              }}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  e.preventDefault();
                  startRun();
                }
              }}
              placeholder="amount:4, limit:4; amount <= limit"
              className="mt-2 min-h-[152px] w-full resize-y rounded-[2px] border border-[var(--line-strong)] bg-[var(--surface)] p-4 font-[family-name:var(--font-mono)] text-[15px] leading-[1.6] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus-visible:border-[var(--ink-soft)] focus-visible:outline-none"
            />

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink-muted)]">
              <span>{specText.length} chars · ⌘↵ to run</span>
              {mode === 'groq' && !hasGroqKey && (
                <span className="text-[var(--warn)]">
                  GROQ_API_KEY missing on server — live Groq lanes will halt, or switch to Deterministic
                </span>
              )}
            </div>

            {parseError && (
              <div
                role="alert"
                className="mt-3 rounded-[2px] border border-[color-mix(in_srgb,var(--fail)_40%,transparent)] bg-[var(--surface)] px-4 py-3 font-[family-name:var(--font-mono)] text-[13px] text-[var(--fail)]"
              >
                Parse failure at <code className="text-[var(--ink)]">{parseError.clause}</code>:{' '}
                {parseError.message}
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => startRun()}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-[2px] bg-[var(--ink)] px-5 text-[14px] font-medium text-[var(--bg)] transition-colors duration-[120ms] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] disabled:bg-[var(--surface-3)] disabled:text-[var(--ink-muted)]"
              >
                <span>Run the competition</span>
                <IconArrowRight size={16} />
              </button>
              <span className="text-[14px] text-[var(--ink-muted)]">
                Free to run. No wallet needed.
              </span>
            </div>

            {/* Example specs */}
            <div className="mt-4 flex flex-wrap gap-2">
              {EXAMPLE_SPECS.map((ex) => (
                <button
                  key={ex.label}
                  type="button"
                  onClick={() => {
                    setSpecText(ex.text);
                    setParseError(null);
                  }}
                  className="inline-flex h-9 items-center rounded-[2px] border border-[var(--line)] bg-[var(--surface)] px-3 text-[13px] text-[var(--ink-soft)] transition-colors duration-[120ms] hover:border-[var(--line-strong)] hover:text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]"
                >
                  {ex.label}
                </button>
              ))}
            </div>
          </motion.div>
        </section>
      )}

      {/* Running / Halted State */}
      {(phase === 'running' || phase === 'halted') && (
        <section aria-labelledby="arena-running-title" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--line)] pb-4">
            <h1
              id="arena-running-title"
              className="font-[family-name:var(--font-display)] text-[24px] leading-[1.2] md:text-[32px]"
            >
              {phase === 'halted' ? 'Run halted' : 'Competing netlists'}
            </h1>
            <div className="flex items-center gap-3">
              {phase === 'halted' && (
                <button
                  type="button"
                  onClick={handleResume}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-[2px] bg-[var(--ink)] px-4 text-[13px] font-medium text-[var(--bg)] transition-colors duration-[120ms] hover:bg-white"
                >
                  Resume run
                </button>
              )}
              <button
                type="button"
                onClick={handleCancel}
                className="inline-flex h-10 items-center justify-center rounded-[2px] border border-[var(--line-strong)] px-4 text-[13px] text-[var(--ink)] transition-colors duration-[120ms] hover:border-[var(--ink-soft)]"
              >
                Cancel
              </button>
            </div>
          </div>

          {runError && (
            <div
              role="alert"
              className="rounded-[2px] border border-[color-mix(in_srgb,var(--fail)_40%,transparent)] bg-[var(--surface)] px-4 py-3 font-[family-name:var(--font-mono)] text-[13px] text-[var(--fail)]"
            >
              {runError}
            </div>
          )}

          <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
            {/* Left rail */}
            <aside className="rounded-[2px] border border-[var(--line)] bg-[var(--surface)] p-4 lg:sticky lg:top-20 lg:self-start">
              <div className="flex items-center justify-between">
                <span className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                  Rule specification
                </span>
                <button
                  type="button"
                  onClick={handleCancel}
                  className="font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink-soft)] underline hover:text-[var(--ink)]"
                >
                  Edit spec
                </button>
              </div>
              <pre className="mt-3 whitespace-pre-wrap break-words font-[family-name:var(--font-mono)] text-[13px] leading-[1.5] text-[var(--ink)]">
                {specText}
              </pre>
              {parsedMeta && (
                <div className="mt-4 border-t border-[var(--line)] pt-3 font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink-muted)] tabular-nums">
                  <div>
                    {parsedMeta.nIn} in → {parsedMeta.nOut} out ·{' '}
                    {parsedMeta.exhaustive ? 'exhaustive' : 'sampled'}{' '}
                    {parsedMeta.rows.toLocaleString('en-US')} rows
                  </div>
                </div>
              )}
              <div className="mt-4 border-t border-[var(--line)] pt-3 font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink-soft)]">
                Run clock:{' '}
                <Numeral value={Number((elapsedMs / 1000).toFixed(1))} live suffix="s" />
              </div>
            </aside>

            {/* Right stage panel — faint interior hairline grid on stage panel ONLY */}
            <div
              className="stage-panel-grid relative rounded-[2px] border border-[var(--line-strong)] bg-[var(--surface)]"
              aria-live="polite"
            >
              {lanes.map((lane) => {
                const dotColor =
                  lane.status === 'done'
                    ? 'bg-[var(--pass)]'
                    : lane.status === 'failed'
                      ? 'bg-[var(--fail)]'
                      : lane.status === 'proposing' || lane.status === 'minimising'
                        ? 'bg-[var(--warn)]'
                        : 'bg-[var(--ink-muted)]';

                const stateText =
                  lane.status === 'proposing'
                    ? 'Proposing'
                    : lane.status === 'minimising'
                      ? 'Minimising'
                      : lane.status === 'done'
                        ? 'Done'
                        : lane.status === 'failed'
                          ? 'Failed'
                          : 'Waiting';

                return (
                  <div
                    key={lane.id}
                    className="grid grid-cols-1 items-center gap-4 border-b border-[var(--line)] px-4 py-3 last:border-b-0 sm:grid-cols-[148px_minmax(0,1fr)_96px]"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`h-2 w-2 rounded-full ${dotColor}`} aria-hidden="true" />
                        <span className="font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink)]">
                          {lane.shortName}
                        </span>
                      </div>
                      <div className="mt-1 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.1em] text-[var(--ink-muted)]">
                        {stateText}
                      </div>
                    </div>

                    <div className="h-[104px]">
                      {lane.status === 'failed' ? (
                        <div className="flex h-full items-center rounded-[2px] border border-[color-mix(in_srgb,var(--fail)_40%,transparent)] bg-[var(--surface-2)] px-4 font-[family-name:var(--font-mono)] text-[12px] text-[var(--fail)]">
                          {lane.errorClass ?? 'Agent failed'}
                        </div>
                      ) : lane.netlistHex && lane.netlistHex !== '0x' ? (
                        <GateGraph
                          netlistHex={lane.netlistHex}
                          nIn={lane.nIn}
                          nOut={lane.nOut}
                          heightClass="h-[104px]"
                          interactive={false}
                          maxRenderGates={48}
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center rounded-[2px] border border-[var(--line)] bg-[var(--surface-2)] font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink-muted)]">
                          {stateText}…
                        </div>
                      )}
                    </div>

                    <div className="text-right font-[family-name:var(--font-mono)]">
                      {lane.gates > 0 ? (
                        <>
                          <Numeral
                            value={lane.gates}
                            live={lane.status === 'minimising'}
                            className="text-[20px] text-[var(--ink)]"
                          />
                          <div className="text-[11px] text-[var(--ink-muted)]">gates</div>
                        </>
                      ) : (
                        <span className="text-[12px] text-[var(--ink-muted)]">—</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Verdict State */}
      {phase === 'verdict' && selectedCandidate && (
        <section aria-labelledby="arena-verdict-title" className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--line)] pb-4">
            <div>
              <p className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                Verification verdict · {specText}
              </p>
              <h1
                id="arena-verdict-title"
                className="mt-1 font-[family-name:var(--font-display)] text-[24px] leading-[1.2] md:text-[32px]"
              >
                {selectedCandidate.passed ? 'Smallest verified netlist' : 'Candidate inspection'}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {permalinkSlug && (
                <Link
                  href={`/r/${permalinkSlug}`}
                  className="inline-flex h-10 items-center rounded-[2px] border border-[var(--line-strong)] px-3 font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink)] transition-colors duration-[120ms] hover:border-[var(--ink-soft)]"
                >
                  Open permalink
                </Link>
              )}
              <button
                type="button"
                onClick={() => setPhase('idle')}
                className="inline-flex h-10 items-center rounded-[2px] border border-[var(--line-strong)] px-3 text-[13px] text-[var(--ink-soft)] transition-colors duration-[120ms] hover:border-[var(--ink-soft)] hover:text-[var(--ink)]"
              >
                New spec
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(360px,480px)]">
            {/* Ranked table (opaque --surface above backdrop) */}
            <div className="overflow-x-auto rounded-[2px] border border-[var(--line)] bg-[var(--surface)]">
              <table className="w-full border-collapse [&_th]:h-10 [&_th]:border-b [&_th]:border-[var(--line-strong)] [&_th]:px-4 [&_th]:text-left [&_td]:h-12 [&_td]:border-b [&_td]:border-[var(--line)] [&_td]:px-4 [&_td]:text-left">
                <thead>
                  <tr className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.1em] text-[var(--ink-muted)]">
                    <th>Agent</th>
                    <th>Gates</th>
                    <th>Rows checked</th>
                    <th>Result</th>
                    <th>Δ vs initial</th>
                  </tr>
                </thead>
                <tbody>
                  {lanes.map((row, idx) => {
                    const isSelected = row.id === selectedCandidate.id;
                    const delta = row.gates - (row.initialGates || worstGates);
                    return (
                      <tr
                        key={row.id}
                        tabIndex={0}
                        onClick={() => setSelectedCandidateId(row.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedCandidateId(row.id);
                          } else if (e.key === 'ArrowDown' && idx < lanes.length - 1) {
                            e.preventDefault();
                            setSelectedCandidateId(lanes[idx + 1].id);
                          } else if (e.key === 'ArrowUp' && idx > 0) {
                            e.preventDefault();
                            setSelectedCandidateId(lanes[idx - 1].id);
                          }
                        }}
                        className={`cursor-pointer transition-colors duration-[120ms] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[var(--ink)] ${
                          isSelected
                            ? 'bg-[var(--surface-2)] shadow-[inset_2px_0_0_var(--ink)]'
                            : 'hover:bg-[var(--surface-2)]/50'
                        }`}
                      >
                        <td className="font-[family-name:var(--font-mono)] text-[13px] text-[var(--ink)]">
                          <div>{row.shortName}</div>
                          <div className="text-[11px] text-[var(--ink-muted)]">{row.model}</div>
                        </td>
                        <td>
                          <Numeral value={row.gates} className="text-[14px] text-[var(--ink)]" />
                        </td>
                        <td className="font-[family-name:var(--font-mono)] text-[13px] text-[var(--ink-soft)] tabular-nums">
                          {row.verifiedRows.toLocaleString('en-US')}{' '}
                          <span className="text-[11px] text-[var(--ink-muted)]">
                            {row.exhaustive ? 'exact' : 'sampled'}
                          </span>
                        </td>
                        <td>
                          {row.passed ? (
                            <span className="inline-flex items-center gap-1 rounded-[2px] border border-[color-mix(in_srgb,var(--pass)_40%,transparent)] px-2 py-0.5 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.1em] text-[var(--pass)]">
                              {row.exhaustive ? 'PASSES' : 'SAMPLED'}
                              <IconCheck size={16} className="h-3 w-3" />
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-[2px] border border-[color-mix(in_srgb,var(--fail)_40%,transparent)] px-2 py-0.5 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.1em] text-[var(--fail)]">
                              FAILS
                              <IconClose size={16} className="h-3 w-3" />
                            </span>
                          )}
                        </td>
                        <td className="font-[family-name:var(--font-mono)] text-[13px] text-[var(--ink-soft)] tabular-nums">
                          {delta < 0 ? `${delta} gates` : delta === 0 ? '0' : `+${delta}`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Detail pane */}
            <aside className="space-y-4 rounded-[2px] border border-[var(--line-strong)] bg-[var(--surface)] p-4 lg:sticky lg:top-20 lg:self-start">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                    {selectedCandidate.model}
                  </p>
                  <p className="mt-0.5 font-[family-name:var(--font-mono)] text-[14px] text-[var(--ink)] tabular-nums">
                    {selectedCandidate.gates} gates · {selectedCandidate.nIn}→{selectedCandidate.nOut}
                  </p>
                </div>
                {selectedCandidate.initialGates > selectedCandidate.gates && (
                  <span className="font-[family-name:var(--font-mono)] text-[12px] text-[var(--pass)] tabular-nums">
                    cut {selectedCandidate.initialGates - selectedCandidate.gates} gates
                  </span>
                )}
              </div>

              <GateGraph
                netlistHex={selectedCandidate.netlistHex}
                nIn={selectedCandidate.nIn}
                nOut={selectedCandidate.nOut}
                heightClass="h-[300px]"
                interactive
              />

              <EquivalenceStrip
                passed={selectedCandidate.passed}
                verifiedRows={selectedCandidate.verifiedRows}
                exhaustive={selectedCandidate.exhaustive}
                oursBits={selectedCandidate.actualSampleBits}
                ticks={selectedCandidate.ticks}
                firstFailingRow={selectedCandidate.firstFailingRow}
              />

              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  disabled={!selectedCandidate.passed}
                  onClick={() => setTapeOutOpen(true)}
                  className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-[2px] bg-[var(--ink)] px-5 text-[14px] font-medium text-[var(--bg)] transition-colors duration-[120ms] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] disabled:bg-[var(--surface-3)] disabled:text-[var(--ink-muted)]"
                >
                  Tape out this netlist
                </button>
                <button
                  type="button"
                  onClick={() => setShowFullNetlist((v) => !v)}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-[2px] border border-[var(--line-strong)] px-4 text-[14px] text-[var(--ink)] transition-colors duration-[120ms] hover:border-[var(--ink-soft)]"
                >
                  {showFullNetlist ? 'Hide netlist' : 'View full netlist'}
                </button>
              </div>

              {showFullNetlist && (
                <div className="rounded-[2px] border border-[var(--line)] bg-[var(--surface-2)] p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.1em] text-[var(--ink-muted)]">
                      TAP-02 hex ({(selectedCandidate.netlistHex.length - 2) / 2} bytes)
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(selectedCandidate.netlistHex);
                        setCopiedNetlist(true);
                        setTimeout(() => setCopiedNetlist(false), 1500);
                      }}
                      className="inline-flex items-center gap-1.5 font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-soft)] hover:text-[var(--ink)]"
                    >
                      <IconCopy size={16} className="h-3.5 w-3.5" />
                      <span>{copiedNetlist ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <pre className="scroll-fade-x mt-2 max-h-36 overflow-auto font-[family-name:var(--font-mono)] text-[12px] break-all text-[var(--ink-soft)]">
                    {selectedCandidate.netlistHex}
                  </pre>
                </div>
              )}
            </aside>
          </div>
        </section>
      )}

      {selectedCandidate && (
        <TapeOutDialog
          open={tapeOutOpen}
          onClose={() => setTapeOutOpen(false)}
          netlistHex={selectedCandidate.netlistHex}
          nIn={selectedCandidate.nIn}
          nOut={selectedCandidate.nOut}
          gates={selectedCandidate.gates}
          oursSampleBits={selectedCandidate.actualSampleBits}
        />
      )}
    </div>
  );
}
