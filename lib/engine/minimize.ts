import { bytesToHex, encodeNetlist, Gate, NandGate, simRows } from './tap02';
import { EquivalenceCheck, verifyEquivalence } from './truth';

export type MinimizeStep = {
  pass: string;
  gatesBefore: number;
  gatesAfter: number;
  removedIndices: number[];
};

export type MinimizeResult = {
  initialGates: number;
  gates: NandGate[];
  finalGates: number;
  netlistHex: `0x${string}`;
  steps: MinimizeStep[];
  verification: EquivalenceCheck;
};

type CircuitDag = {
  nIn: number;
  nOut: number;
  nodes: { a: number; b: number }[];
  outputs: number[];
};

function gatesToDag(gates: NandGate[], nIn: number, nOut: number): CircuitDag {
  const G = gates.length;
  const outputs: number[] = [];
  for (let i = 0; i < nOut; i++) {
    outputs.push(2 + nIn + G - nOut + i);
  }
  return {
    nIn,
    nOut,
    nodes: gates.map((g) => ({ a: g.a, b: g.b })),
    outputs,
  };
}

function replaceWire(dag: CircuitDag, fromWire: number, toWire: number): void {
  for (const n of dag.nodes) {
    if (n.a === fromWire) n.a = toWire;
    if (n.b === fromWire) n.b = toWire;
  }
  for (let i = 0; i < dag.outputs.length; i++) {
    if (dag.outputs[i] === fromWire) dag.outputs[i] = toWire;
  }
}

function pruneDead(dag: CircuitDag): { dag: CircuitDag; removedIndices: number[] } {
  const firstGate = 2 + dag.nIn;
  const reachable = new Set<number>(dag.outputs);
  for (let idx = dag.nodes.length - 1; idx >= 0; idx--) {
    const wire = firstGate + idx;
    if (reachable.has(wire)) {
      reachable.add(dag.nodes[idx].a);
      reachable.add(dag.nodes[idx].b);
    }
  }

  const wireMap = new Map<number, number>();
  for (let w = 0; w < firstGate; w++) wireMap.set(w, w);

  const newNodes: { a: number; b: number }[] = [];
  const removedIndices: number[] = [];
  for (let idx = 0; idx < dag.nodes.length; idx++) {
    const oldWire = firstGate + idx;
    if (!reachable.has(oldWire)) {
      removedIndices.push(idx);
      continue;
    }
    const newWire = firstGate + newNodes.length;
    wireMap.set(oldWire, newWire);
    newNodes.push({
      a: wireMap.get(dag.nodes[idx].a) ?? dag.nodes[idx].a,
      b: wireMap.get(dag.nodes[idx].b) ?? dag.nodes[idx].b,
    });
  }

  return {
    dag: {
      nIn: dag.nIn,
      nOut: dag.nOut,
      nodes: newNodes,
      outputs: dag.outputs.map((w) => wireMap.get(w) ?? w),
    },
    removedIndices,
  };
}

/**
 * Materialize DAG back to TAP-02 NandGate[] where the last `nOut` gates are the outputs in order.
 */
function dagToGates(dag: CircuitDag): NandGate[] {
  const firstGate = 2 + dag.nIn;
  const nodes = dag.nodes.map((n) => ({ a: n.a, b: n.b }));
  const outputs = [...dag.outputs];

  // Check if each output wire is already the exact last nOut gates in order
  const G = nodes.length;
  const alreadyAligned =
    G >= dag.nOut &&
    outputs.every((w, i) => w === firstGate + G - dag.nOut + i);

  if (alreadyAligned) {
    return nodes.map((n) => ({ op: 0 as const, a: n.a, b: n.b }));
  }

  // Otherwise, check which outputs can be moved to the tail vs buffered via double inversion or NAND(w, 1)
  // First, identify if each output is a gate wire not referenced by any gate after it and distinct across outputs.
  const usedAsInput = new Set<number>();
  for (const n of nodes) {
    usedAsInput.add(n.a);
    usedAsInput.add(n.b);
  }
  const seenOut = new Set<number>();
  const finalOutWires: number[] = [];

  // Reorder non-output gates first, then output gates, buffering any output that is const/input/duplicate/used internally
  const outSet = new Set<number>();
  const canPlaceDirectly = new Set<number>();
  for (const w of outputs) {
    if (
      w >= firstGate &&
      !usedAsInput.has(w) &&
      !seenOut.has(w)
    ) {
      canPlaceDirectly.add(w);
      seenOut.add(w);
    }
  }

  const orderedNodes: { a: number; b: number }[] = [];
  const wireMap = new Map<number, number>();
  for (let w = 0; w < firstGate; w++) wireMap.set(w, w);

  for (let idx = 0; idx < nodes.length; idx++) {
    const oldWire = firstGate + idx;
    if (canPlaceDirectly.has(oldWire)) continue;
    const newWire = firstGate + orderedNodes.length;
    wireMap.set(oldWire, newWire);
    orderedNodes.push({
      a: wireMap.get(nodes[idx].a) ?? nodes[idx].a,
      b: wireMap.get(nodes[idx].b) ?? nodes[idx].b,
    });
  }

  // Append outputs in order
  for (const oldOut of outputs) {
    if (canPlaceDirectly.has(oldOut)) {
      const src = nodes[oldOut - firstGate];
      const newWire = firstGate + orderedNodes.length;
      wireMap.set(oldOut, newWire);
      orderedNodes.push({
        a: wireMap.get(src.a) ?? src.a,
        b: wireMap.get(src.b) ?? src.b,
      });
      finalOutWires.push(newWire);
    } else {
      // Must buffer: NOT(NOT(w)) = 2 gates (NAND(w, w) then NAND(inv, inv))
      // Wait: if we already have an inverted gate in nodes or buffer via NAND(w,1) then NAND(inv,1), 2 gates are guaranteed exact
      const mapped = wireMap.get(oldOut) ?? oldOut;
      const invWire = firstGate + orderedNodes.length;
      orderedNodes.push({ a: mapped, b: mapped });
      const bufWire = firstGate + orderedNodes.length;
      orderedNodes.push({ a: invWire, b: invWire });
      finalOutWires.push(bufWire);
      outSet.add(bufWire);
    }
  }

  return orderedNodes.map((n) => ({ op: 0 as const, a: n.a, b: n.b }));
}

function evalDag(dag: CircuitDag, rows: bigint[]): bigint[] | null {
  const K = rows.length;
  const mask = (1n << BigInt(K)) - 1n;
  const firstGate = 2 + dag.nIn;
  const totalWires = firstGate + dag.nodes.length;
  const wires = new Array<bigint>(totalWires);
  const defined = new Uint8Array(totalWires);

  wires[0] = 0n;
  defined[0] = 1;
  wires[1] = mask;
  defined[1] = 1;

  for (let j = 0; j < dag.nIn; j++) {
    let pat = 0n;
    const shift = BigInt(j);
    for (let i = 0; i < K; i++) {
      if ((rows[i] >> shift) & 1n) pat |= 1n << BigInt(i);
    }
    wires[2 + j] = pat;
    defined[2 + j] = 1;
  }

  for (let idx = 0; idx < dag.nodes.length; idx++) {
    const { a, b } = dag.nodes[idx];
    if (a >= totalWires || b >= totalWires || !defined[a] || !defined[b]) return null;
    const w = firstGate + idx;
    wires[w] = (~(wires[a] & wires[b])) & mask;
    defined[w] = 1;
  }

  return dag.outputs.map((w) => wires[w]);
}

function outputsMatch(actual: bigint[] | null, expected: bigint[]): boolean {
  if (!actual || actual.length !== expected.length) return false;
  for (let i = 0; i < expected.length; i++) {
    if (actual[i] !== expected[i]) return false;
  }
  return true;
}

/**
 * Deterministic fixed-point NAND netlist minimiser.
 * Never alters the verified truth table over `rows`.
 */
export function minimizeNetlist(
  rawGates: Gate[],
  nIn: number,
  nOut: number,
  rows: bigint[],
  expectedOuts: bigint[],
  exhaustive: boolean
): MinimizeResult {
  const steps: MinimizeStep[] = [];
  if (rawGates.some((g) => g.op !== 0)) {
    const verification = verifyEquivalence(rawGates, nIn, nOut, expectedOuts, rows, exhaustive);
    return {
      initialGates: rawGates.length,
      gates: rawGates.filter((g): g is NandGate => g.op === 0),
      finalGates: rawGates.length,
      netlistHex: bytesToHex(encodeNetlist(rawGates)),
      steps,
      verification,
    };
  }

  const nandGates = rawGates as NandGate[];
  const preCheck = verifyEquivalence(nandGates, nIn, nOut, expectedOuts, rows, exhaustive);
  if (!preCheck.passed) {
    return {
      initialGates: nandGates.length,
      gates: nandGates,
      finalGates: nandGates.length,
      netlistHex: bytesToHex(encodeNetlist(nandGates)),
      steps,
      verification: preCheck,
    };
  }

  let dag = gatesToDag(nandGates, nIn, nOut);
  const firstGate = 2 + nIn;

  // Phase 1: Algebraic folding, double-inversion elimination, CSE, and dead-wire pruning
  for (let iter = 0; iter < 8; iter++) {
    const before = dag.nodes.length;
    let changed = false;
    const seenExpr = new Map<string, number>();
    const invertedOf = new Map<number, number>(); // wire -> source wire if wire == NOT(source)

    for (let idx = 0; idx < dag.nodes.length; idx++) {
      const wire = firstGate + idx;
      const node = dag.nodes[idx];
      let a = node.a;
      let b = node.b;
      if (a > b) {
        const t = a;
        a = b;
        b = t;
      }

      // Constant propagation
      if (a === 0 || b === 0) {
        replaceWire(dag, wire, 1);
        changed = true;
        continue;
      }
      if (a === 1 && b === 1) {
        replaceWire(dag, wire, 0);
        changed = true;
        continue;
      }

      // NOT(x) detection: NAND(x, x) or NAND(1, x)
      let notTarget: number | null = null;
      if (a === b) notTarget = a;
      else if (a === 1) notTarget = b;

      if (notTarget !== null) {
        if (invertedOf.has(notTarget)) {
          // Double inversion: NOT(NOT(orig)) == orig
          const orig = invertedOf.get(notTarget)!;
          replaceWire(dag, wire, orig);
          changed = true;
          continue;
        }
        invertedOf.set(wire, notTarget);
      }

      // CSE
      const key = `${a}:${b}`;
      if (seenExpr.has(key)) {
        replaceWire(dag, wire, seenExpr.get(key)!);
        changed = true;
        continue;
      }
      seenExpr.set(key, wire);
      node.a = a;
      node.b = b;
    }

    const pruned = pruneDead(dag);
    dag = pruned.dag;
    if (dag.nodes.length < before) {
      steps.push({
        pass: 'algebraic-cse-prune',
        gatesBefore: before,
        gatesAfter: dag.nodes.length,
        removedIndices: pruned.removedIndices,
      });
    }
    if (!changed && pruned.removedIndices.length === 0) break;
  }

  // Phase 2: Truth-table-preserving gate elimination (bypass / constant replacement)
  // Guard runtime for very large netlists by bounding candidate probes
  const maxProbes = dag.nodes.length <= 250 ? dag.nodes.length : 120;
  if (maxProbes > 0 && rows.length <= 65536) {
    let progress = true;
    let round = 0;
    while (progress && round < 4) {
      progress = false;
      round++;
      const before = dag.nodes.length;
      const removedThisRound: number[] = [];

      for (let idx = dag.nodes.length - 1; idx >= 0; idx--) {
        if (dag.nodes.length - idx > maxProbes && dag.nodes.length > 250) break;
        const wire = firstGate + idx;
        const { a, b } = dag.nodes[idx];
        const replacements = Array.from(new Set([0, 1, a, b])).filter((r) => r < wire);

        for (const cand of replacements) {
          // Clone shallowly and apply replacement
          const trial: CircuitDag = {
            nIn: dag.nIn,
            nOut: dag.nOut,
            nodes: dag.nodes.map((n) => ({
              a: n.a === wire ? cand : n.a,
              b: n.b === wire ? cand : n.b,
            })),
            outputs: dag.outputs.map((w) => (w === wire ? cand : w)),
          };
          const outTrial = evalDag(trial, rows);
          if (outputsMatch(outTrial, expectedOuts)) {
            dag = pruneDead(trial).dag;
            removedThisRound.push(idx);
            progress = true;
            break;
          }
        }
        if (progress) break; // restart index cleanly after pruning
      }

      if (dag.nodes.length < before) {
        steps.push({
          pass: 'equivalence-elimination',
          gatesBefore: before,
          gatesAfter: dag.nodes.length,
          removedIndices: removedThisRound,
        });
      }
    }
  }

  const finalGates = dagToGates(dag);
  const netlistHex = bytesToHex(encodeNetlist(finalGates));
  const verification = verifyEquivalence(
    finalGates,
    nIn,
    nOut,
    expectedOuts,
    rows,
    exhaustive
  );

  // Safety guard: never return a smaller netlist if alignment/verification ever disagreed
  if (!verification.passed) {
    return {
      initialGates: nandGates.length,
      gates: nandGates,
      finalGates: nandGates.length,
      netlistHex: bytesToHex(encodeNetlist(nandGates)),
      steps: [],
      verification: preCheck,
    };
  }

  return {
    initialGates: nandGates.length,
    gates: finalGates,
    finalGates: finalGates.length,
    netlistHex,
    steps,
    verification,
  };
}
