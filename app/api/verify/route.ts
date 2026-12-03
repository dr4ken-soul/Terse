import { NextRequest } from 'next/server';
import { isAddress } from 'viem';
import {
  ChainReadError,
  evalCircuitOnChain,
  readCircuitFromChain,
} from '@/lib/chain/client';
import { classifyNetlist, formatLabelHuman, simRows } from '@/lib/engine/tap02';
import { buildVerificationRows, formatBitPreview } from '@/lib/engine/truth';
import censusData from '@/data/census.json';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  let body: { processor?: string; circuitId?: number | string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return Response.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const processor = (body.processor ?? '').trim();
  const circuitId = Number(body.circuitId);

  if (!isAddress(processor)) {
    return Response.json(
      { error: 'Enter a valid 0x processor address.', code: 'BAD_INPUT' },
      { status: 400 }
    );
  }
  if (!Number.isInteger(circuitId) || circuitId < 1) {
    return Response.json(
      { error: 'Circuit ID must be a positive integer (>= 1).', code: 'BAD_INPUT' },
      { status: 400 }
    );
  }

  try {
    const circuit = await readCircuitFromChain(processor as `0x${string}`, circuitId);

    const hasLatch = circuit.nState > 0 || circuit.parsedGates.some((g) => g.op === 1);
    if (hasLatch) {
      return Response.json({
        cpu: circuit.cpu,
        id: circuit.id,
        blockNumber: circuit.blockNumber,
        nIn: circuit.nIn,
        nOut: circuit.nOut,
        nState: circuit.nState,
        gatesCount: circuit.gatesCount,
        netlistHex: circuit.netlistHex,
        label: 'sequential',
        labelHuman: 'Sequential (LATCH)',
        sequential: true,
        sequentialMessage: `Sequential circuit (nState = ${circuit.nState}). eval() is unavailable.`,
      });
    }

    const label = classifyNetlist(
      circuit.parsedGates,
      circuit.nIn,
      circuit.nOut,
      circuit.nState
    );

    const plan = buildVerificationRows(circuit.nIn);
    const simOuts = simRows(circuit.parsedGates, circuit.nIn, circuit.nOut, plan.rows);
    if (!simOuts) {
      return Response.json(
        { error: 'Local simulation failed on this netlist.', code: 'SIM_FAIL' },
        { status: 422 }
      );
    }

    // Probe chain eval() across deterministic vectors at the exact same blockNumber
    const probeIndices = [0, 1, 2, 3, Math.floor(plan.rows.length / 2), plan.rows.length - 1]
      .filter((v, idx, arr) => v >= 0 && v < plan.rows.length && arr.indexOf(v) === idx)
      .slice(0, 6);

    const evalProbes: {
      rowHex: string;
      oursHex: string;
      chainHex: string;
      match: boolean;
    }[] = [];

    let evalError: string | undefined;
    let chainSampleBits = '0b';
    let ourSampleBits = '0b';

    try {
      const results = await Promise.all(
        probeIndices.map(async (rIdx) => {
          const rowVal = plan.rows[rIdx];
          let ours = 0n;
          for (let o = 0; o < circuit.nOut; o++) {
            if ((simOuts[o] >> BigInt(rIdx)) & 1n) ours |= 1n << BigInt(o);
          }
          const chainRes = await evalCircuitOnChain(
            circuit.cpu,
            circuit.id,
            circuit.nIn,
            circuit.nOut,
            rowVal,
            circuit.blockNumber
          );
          return {
            rowVal,
            ours,
            chain: chainRes.output,
            match: ours === chainRes.output,
          };
        })
      );

      for (const p of results) {
        evalProbes.push({
          rowHex: '0x' + p.rowVal.toString(16),
          oursHex: '0x' + p.ours.toString(16),
          chainHex: '0x' + p.chain.toString(16),
          match: p.match,
        });
        ourSampleBits += (p.ours & 1n).toString();
        chainSampleBits += (p.chain & 1n).toString();
      }
    } catch (err) {
      evalError = err instanceof Error ? err.message : 'eval() reverted';
    }

    const allProbesMatch = evalProbes.length > 0 && evalProbes.every((p) => p.match) && !evalError;

    // Look up smallest known census equivalent for the same function
    const matchInCensus = censusData.specimens.find(
      (s) =>
        s.label === label &&
        s.nIn === circuit.nIn &&
        s.nOut === circuit.nOut &&
        s.nState === 0
    );

    const minimalKnownGates = matchInCensus ? matchInCensus.minimalGates : circuit.gatesCount;
    const minimalExample = matchInCensus ? matchInCensus.minimalExample : undefined;
    const minimalSlug = matchInCensus ? matchInCensus.minimalSlug : undefined;

    return Response.json({
      cpu: circuit.cpu,
      id: circuit.id,
      blockNumber: circuit.blockNumber,
      nIn: circuit.nIn,
      nOut: circuit.nOut,
      nState: circuit.nState,
      gatesCount: circuit.gatesCount,
      netlistHex: circuit.netlistHex,
      label,
      labelHuman: formatLabelHuman(label),
      sequential: false,
      verifiedRows: plan.rows.length,
      exhaustive: plan.exhaustive,
      evalProbes,
      evalMatched: allProbesMatch,
      evalError,
      ourBitsPreview: formatBitPreview(simOuts[0], 64),
      chainBitsPreview: evalError ? undefined : chainSampleBits,
      ourProbeBits: ourSampleBits,
      minimalKnownGates,
      minimalExample,
      minimalSlug,
    });
  } catch (err) {
    if (err instanceof ChainReadError) {
      const status = err.code === 'RPC_ERROR' ? 503 : 404;
      return Response.json({ error: err.message, code: err.code }, { status });
    }
    return Response.json(
      { error: err instanceof Error ? err.message : 'Verification failed', code: 'RPC_ERROR' },
      { status: 500 }
    );
  }
}
