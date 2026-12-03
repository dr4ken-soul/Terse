import { minimizeNetlist } from '../engine/minimize';
import { parseSpec, ParsedSpec } from '../engine/spec';
import { bytesToHex, encodeNetlist, Gate } from '../engine/tap02';
import { buildVerificationRows } from '../engine/truth';
import { DETERMINISTIC_AGENTS } from './deterministic';
import { GROQ_AGENTS, GroqAgentError } from './groq';
import { groqRunQueue } from './queue';
import { AgentAdapter, CandidateResult, LaneId } from './types';

export type RunMode = 'groq' | 'deterministic';

export type RunEvent =
  | {
      type: 'parsed';
      spec: { text: string; signals: ParsedSpec['signals']; nIn: number; nOut: number; rule: string; rows: number; exhaustive: boolean };
    }
  | { type: 'lane'; lane: CandidateResult }
  | {
      type: 'ranked';
      halted: boolean;
      candidates: CandidateResult[];
      winnerId: LaneId | null;
      permalinkSlug: string;
    };

export function encodeRunSlug(specText: string, mode: RunMode): string {
  const payload = JSON.stringify({ s: specText, m: mode });
  return Buffer.from(payload, 'utf8').toString('base64url');
}

export function decodeRunSlug(slug: string): { specText: string; mode: RunMode } | null {
  try {
    const raw = Buffer.from(slug, 'base64url').toString('utf8');
    const parsed = JSON.parse(raw) as { s?: string; m?: string };
    if (typeof parsed.s === 'string' && parsed.s.length > 0) {
      return {
        specText: parsed.s,
        mode: parsed.m === 'groq' ? 'groq' : 'deterministic',
      };
    }
  } catch {
    // Fallback: try plain base64url spec string
    try {
      const plain = Buffer.from(slug, 'base64url').toString('utf8');
      if (plain.length >= 3) return { specText: plain, mode: 'deterministic' };
    } catch {
      return null;
    }
  }
  return null;
}

export async function executeRun(
  specText: string,
  mode: RunMode,
  onEvent: (ev: RunEvent) => void,
  signal: AbortSignal,
  completedLanes?: Partial<Record<LaneId, CandidateResult>>
): Promise<RunEvent> {
  const parsed = parseSpec(specText);
  if (!parsed.ok) {
    throw new Error(`PARSE_ERROR:${JSON.stringify(parsed.error)}`);
  }

  const spec = parsed.spec;
  const plan = buildVerificationRows(spec.nIn);
  const expectedOuts = spec.evaluateRows(plan.rows);

  onEvent({
    type: 'parsed',
    spec: {
      text: spec.text,
      signals: spec.signals,
      nIn: spec.nIn,
      nOut: spec.nOut,
      rule: spec.rule,
      rows: plan.rows.length,
      exhaustive: plan.exhaustive,
    },
  });

  const adapters: AgentAdapter[] = mode === 'groq' ? GROQ_AGENTS : DETERMINISTIC_AGENTS;

  const runOneLane = async (adapter: AgentAdapter): Promise<CandidateResult> => {
    const preserved = completedLanes?.[adapter.id];
    if (preserved && preserved.status === 'done') {
      onEvent({ type: 'lane', lane: preserved });
      return preserved;
    }

    const start = Date.now();
    const initial: CandidateResult = {
      id: adapter.id,
      model: adapter.model,
      shortName: adapter.shortName,
      status: 'proposing',
      initialGates: 0,
      gates: 0,
      netlistHex: '0x',
      nIn: spec.nIn,
      nOut: spec.nOut,
      verifiedRows: plan.rows.length,
      exhaustive: plan.exhaustive,
      passed: false,
    };
    onEvent({ type: 'lane', lane: initial });

    let proposalGates: Gate[];
    try {
      const proposal = await adapter.propose(spec, signal);
      proposalGates = proposal.gates;
    } catch (err) {
      const errorClass =
        err instanceof GroqAgentError
          ? err.errorClass
          : err instanceof Error
            ? err.name
            : 'Agent failed';
      const failed: CandidateResult = {
        ...initial,
        status: 'failed',
        errorClass,
        durationMs: Date.now() - start,
      };
      onEvent({ type: 'lane', lane: failed });
      return failed;
    }

    const rawHex = bytesToHex(encodeNetlist(proposalGates));
    onEvent({
      type: 'lane',
      lane: {
        ...initial,
        status: 'minimising',
        initialGates: proposalGates.length,
        gates: proposalGates.length,
        netlistHex: rawHex,
      },
    });

    const minRes = minimizeNetlist(
      proposalGates,
      spec.nIn,
      spec.nOut,
      plan.rows,
      expectedOuts,
      plan.exhaustive
    );

    const done: CandidateResult = {
      id: adapter.id,
      model: adapter.model,
      shortName: adapter.shortName,
      status: 'done',
      initialGates: minRes.initialGates,
      gates: minRes.finalGates,
      netlistHex: minRes.netlistHex,
      nIn: spec.nIn,
      nOut: spec.nOut,
      verifiedRows: minRes.verification.verifiedRows,
      exhaustive: minRes.verification.exhaustive,
      passed: minRes.verification.passed,
      firstFailingRow: minRes.verification.firstFailingRow,
      expectedSampleBits: minRes.verification.expectedSampleBits,
      actualSampleBits: minRes.verification.actualSampleBits,
      ticks: minRes.verification.ticks,
      eliminationCount: Math.max(0, minRes.initialGates - minRes.finalGates),
      durationMs: Date.now() - start,
    };
    onEvent({ type: 'lane', lane: done });
    return done;
  };

  const executeAll = () => Promise.all(adapters.map((a) => runOneLane(a)));
  const results = mode === 'groq' ? await groqRunQueue.enqueue(executeAll) : await executeAll();

  const halted = results.some((r) => r.status === 'failed');
  const sorted = [...results].sort((a, b) => {
    if (a.status === 'done' && b.status !== 'done') return -1;
    if (b.status === 'done' && a.status !== 'done') return 1;
    if (a.passed !== b.passed) return a.passed ? -1 : 1;
    if (a.gates !== b.gates) return a.gates - b.gates;
    return b.verifiedRows - a.verifiedRows;
  });

  const winner = sorted.find((c) => c.status === 'done' && c.passed) ?? null;
  const finalEvent: RunEvent = {
    type: 'ranked',
    halted,
    candidates: sorted,
    winnerId: winner?.id ?? null,
    permalinkSlug: encodeRunSlug(spec.text, mode),
  };
  onEvent(finalEvent);
  return finalEvent;
}
