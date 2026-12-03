import { Gate } from '../engine/tap02';
import { ParsedSpec } from '../engine/spec';
import { EquivalenceCheck } from '../engine/truth';

export type LaneId = 'a' | 'b' | 'c';

export type CandidateStatus = 'idle' | 'proposing' | 'minimising' | 'done' | 'failed';

export type CandidateResult = {
  id: LaneId;
  model: string;
  shortName: string;
  status: CandidateStatus;
  initialGates: number;
  gates: number;
  netlistHex: `0x${string}`;
  nIn: number;
  nOut: number;
  verifiedRows: number;
  exhaustive: boolean;
  passed: boolean;
  firstFailingRow?: EquivalenceCheck['firstFailingRow'];
  expectedSampleBits?: string;
  actualSampleBits?: string;
  ticks?: boolean[];
  eliminationCount?: number;
  errorClass?: string;
  durationMs?: number;
};

export type AgentProposal = {
  gates: Gate[];
  rawText?: string;
};

export interface AgentAdapter {
  readonly id: LaneId;
  readonly model: string;
  readonly shortName: string;
  propose(spec: ParsedSpec, signal: AbortSignal): Promise<AgentProposal>;
}
