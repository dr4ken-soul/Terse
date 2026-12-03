'use client';

import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import {
  ReactFlow,
  type Edge,
  type Node,
  type ReactFlowInstance,
  Controls,
} from '@xyflow/react';
import dagre from 'dagre';
import { GateNode } from './GateNode';
import { hexToBytes, parseNetlist } from '@/lib/engine/tap02';
import { useApp } from '@/components/providers/AppProvider';

const nodeTypes = { gate: GateNode };

type GraphProps = {
  netlistHex: string;
  nIn: number;
  nOut: number;
  heightClass?: string;
  interactive?: boolean;
  /** Optional indices of gates currently animating elimination */
  eliminatedIndices?: number[];
  /** Cap rendered nodes for massive 2,000+ gate circuits while keeping topology accurate */
  maxRenderGates?: number;
  className?: string;
};

class GraphErrorBoundary extends Component<
  { fallbackText: string; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallbackText: string; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full flex-col justify-between p-4 font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink-muted)]">
          <span>Graph render error — text netlist preserved:</span>
          <code className="mt-2 block overflow-x-auto text-[var(--ink-soft)]">{this.props.fallbackText}</code>
        </div>
      );
    }
    return this.props.children;
  }
}

function buildDagreLayout(
  netlistHex: string,
  nIn: number,
  nOut: number,
  eliminatedSet: Set<number>,
  maxRenderGates: number
): { nodes: Node[]; edges: Edge[]; truncated: boolean; totalGates: number } {
  let gates;
  try {
    gates = parseNetlist(hexToBytes(netlistHex));
  } catch {
    return { nodes: [], edges: [], truncated: false, totalGates: 0 };
  }

  const totalGates = gates.length;
  const truncated = totalGates > maxRenderGates;
  const displayGates = truncated ? gates.slice(0, maxRenderGates) : gates;
  const firstGate = 2 + nIn;

  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: 'LR', nodesep: 18, ranksep: 38, marginx: 16, marginy: 16 });
  g.setDefaultEdgeLabel(() => ({}));

  const rawNodes: Node[] = [];
  const rawEdges: Edge[] = [];
  const addedWires = new Set<number>();

  const ensureWireNode = (wire: number, kind: 'const' | 'in' | 'nand' | 'latch' | 'out', label: string, eliminated = false, staggerIndex = 0) => {
    if (addedWires.has(wire)) return;
    addedWires.add(wire);
    const id = `w-${wire}`;
    g.setNode(id, { width: 58, height: 28 });
    rawNodes.push({
      id,
      type: 'gate',
      position: { x: 0, y: 0 },
      draggable: false,
      selectable: false,
      data: { kind, label, wire, eliminated, staggerIndex },
    });
  };

  // Add input & constant nodes only if referenced
  const referenced = new Set<number>();
  for (const gate of displayGates) {
    if (gate.op === 0) {
      referenced.add(gate.a);
      referenced.add(gate.b);
    } else if (gate.op === 1) {
      referenced.add(gate.d);
    }
  }

  if (referenced.has(0)) ensureWireNode(0, 'const', '0');
  if (referenced.has(1)) ensureWireNode(1, 'const', '1');
  for (let i = 0; i < nIn; i++) {
    const w = 2 + i;
    if (referenced.has(w) || nIn <= 8) {
      ensureWireNode(w, 'in', `in${i}`);
    }
  }

  let elimCounter = 0;
  for (let idx = 0; idx < displayGates.length; idx++) {
    const gate = displayGates[idx];
    const wire = firstGate + idx;
    const isOut = !truncated && idx >= totalGates - nOut;
    const isEliminated = eliminatedSet.has(idx);
    const kind = gate.op === 1 ? 'latch' : isOut ? 'out' : 'nand';
    const label =
      gate.op === 1
        ? `L${idx}`
        : isOut
          ? `out${idx - (totalGates - nOut)}`
          : `g${idx}`;

    ensureWireNode(wire, kind, label, isEliminated, isEliminated ? elimCounter++ : 0);

    if (gate.op === 0) {
      const aId = `w-${gate.a}`;
      const bId = `w-${gate.b}`;
      const tId = `w-${wire}`;
      if (addedWires.has(gate.a)) {
        rawEdges.push({
          id: `e-${idx}-a-${gate.a}`,
          source: aId,
          target: tId,
          animated: false,
          style: {
            stroke: isEliminated ? 'rgba(243,245,246,0.06)' : 'rgba(243,245,246,0.22)',
            strokeWidth: 1.25,
          },
        });
        g.setEdge(aId, tId);
      }
      if (gate.b !== gate.a && addedWires.has(gate.b)) {
        rawEdges.push({
          id: `e-${idx}-b-${gate.b}`,
          source: bId,
          target: tId,
          animated: false,
          style: {
            stroke: isEliminated ? 'rgba(243,245,246,0.06)' : 'rgba(243,245,246,0.22)',
            strokeWidth: 1.25,
          },
        });
        g.setEdge(bId, tId);
      }
    } else if (gate.op === 1 && addedWires.has(gate.d)) {
      const dId = `w-${gate.d}`;
      const tId = `w-${wire}`;
      rawEdges.push({
        id: `e-${idx}-d-${gate.d}`,
        source: dId,
        target: tId,
        style: { stroke: 'rgba(232,180,90,0.45)', strokeWidth: 1.25 },
      });
      g.setEdge(dId, tId);
    }
  }

  dagre.layout(g);

  const layoutNodes = rawNodes.map((node) => {
    const pos = g.node(node.id);
    return {
      ...node,
      position: {
        x: (pos?.x ?? 0) - 29,
        y: (pos?.y ?? 0) - 14,
      },
    };
  });

  return { nodes: layoutNodes, edges: rawEdges, truncated, totalGates };
}

export function GateGraph({
  netlistHex,
  nIn,
  nOut,
  heightClass = 'h-[280px]',
  interactive = true,
  eliminatedIndices = [],
  maxRenderGates = 160,
  className = '',
}: GraphProps) {
  const { resolvedReducedMotion } = useApp();
  const [focused, setFocused] = useState(false);
  const [paused, setPaused] = useState(false);
  const rfRef = useRef<ReactFlowInstance | null>(null);

  const elimKey = eliminatedIndices.join(',');
  const layout = useMemo(() => {
    const set = new Set(eliminatedIndices);
    return buildDagreLayout(netlistHex, nIn, nOut, set, maxRenderGates);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [netlistHex, nIn, nOut, elimKey, maxRenderGates]);

  useEffect(() => {
    const onVis = () => setPaused(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // Gate 9: instant reframe on candidate selection, no easing (duration: 0)
  useEffect(() => {
    if (rfRef.current && layout.nodes.length > 0 && !paused) {
      rfRef.current.fitView({ padding: 0.14, duration: 0 });
    }
  }, [netlistHex, layout.nodes.length, paused]);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-[2px] border border-[var(--line)] bg-[var(--surface)] ${heightClass} ${className}`}
      style={{ touchAction: interactive && focused ? 'none' : 'pan-y' }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onClick={() => interactive && setFocused(true)}
      onMouseLeave={() => setFocused(false)}
      aria-hidden="true"
    >
      <GraphErrorBoundary fallbackText={netlistHex}>
        {layout.nodes.length === 0 ? (
          <div className="flex h-full items-center justify-center font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink-muted)]">
            No combinational gate graph
          </div>
        ) : (
          <ReactFlow
            nodes={layout.nodes}
            edges={layout.edges}
            nodeTypes={nodeTypes}
            onInit={(inst) => {
              rfRef.current = inst;
              inst.fitView({ padding: 0.14, duration: 0 });
            }}
            fitView
            fitViewOptions={{ padding: 0.14, duration: 0 }}
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable={false}
            panOnDrag={interactive}
            zoomOnScroll={interactive && focused}
            zoomOnPinch={interactive}
            preventScrolling={interactive && focused}
            minZoom={0.2}
            maxZoom={2}
            proOptions={{ hideAttribution: true }}
          >
            {interactive && !resolvedReducedMotion && <Controls showInteractive={false} />}
          </ReactFlow>
        )}
      </GraphErrorBoundary>

      {layout.truncated && (
        <div className="pointer-events-none absolute right-2 bottom-2 rounded-[2px] border border-[var(--line)] bg-[var(--surface-2)] px-2 py-0.5 font-[family-name:var(--font-mono)] text-[11px] text-[var(--ink-muted)]">
          Showing first {maxRenderGates} of {layout.totalGates} gates
        </div>
      )}
    </div>
  );
}
