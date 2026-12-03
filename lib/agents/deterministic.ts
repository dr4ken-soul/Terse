import { ParsedSpec } from '../engine/spec';
import { AgentAdapter, AgentProposal, LaneId } from './types';

class DeterministicStrategyAdapter implements AgentAdapter {
  constructor(
    readonly id: LaneId,
    readonly model: string,
    readonly shortName: string,
    private readonly variant: 'standard' | 'nand-tree' | 'factor'
  ) {}

  async propose(spec: ParsedSpec, signal: AbortSignal): Promise<AgentProposal> {
    if (signal.aborted) {
      throw new Error('Aborted');
    }
    const { gates } = spec.synthesizeBaseline(this.variant);
    return { gates };
  }
}

export const DETERMINISTIC_AGENTS: AgentAdapter[] = [
  new DeterministicStrategyAdapter('a', 'deterministic/canonical-nand', 'canonical', 'standard'),
  new DeterministicStrategyAdapter('b', 'deterministic/nand-tree-4', 'nand-tree', 'nand-tree'),
  new DeterministicStrategyAdapter('c', 'deterministic/factored-sop', 'factored', 'factor'),
];
