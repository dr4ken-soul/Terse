import { NextRequest } from 'next/server';
import { isAddress } from 'viem';
import { ChainReadError, readCircuitFromChain } from '@/lib/chain/client';
import { classifyNetlist, formatLabelHuman } from '@/lib/engine/tap02';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const cpu = (req.nextUrl.searchParams.get('p') ?? '').trim();
  const idStr = (req.nextUrl.searchParams.get('c') ?? '').trim();
  const id = Number(idStr);

  if (!isAddress(cpu) || !Number.isInteger(id) || id < 1) {
    return Response.json({ error: 'Provide valid ?p=<address>&c=<id>' }, { status: 400 });
  }

  try {
    const circuit = await readCircuitFromChain(cpu as `0x${string}`, id);
    const label = classifyNetlist(
      circuit.parsedGates,
      circuit.nIn,
      circuit.nOut,
      circuit.nState
    );
    return Response.json({
      ...circuit,
      parsedGates: undefined,
      label,
      labelHuman: formatLabelHuman(label),
    });
  } catch (err) {
    if (err instanceof ChainReadError) {
      return Response.json({ error: err.message, code: err.code }, { status: 404 });
    }
    return Response.json({ error: 'Chain read failed', code: 'RPC_ERROR' }, { status: 503 });
  }
}
