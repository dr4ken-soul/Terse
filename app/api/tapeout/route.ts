import { NextRequest } from 'next/server';
import { isAddress } from 'viem';
import {
  encodeTapeoutCalldata,
  getXLayerClient,
  HERO_MINIMAL_TARGET,
  readProcessorFees,
  XLAYER_CHAIN_ID,
} from '@/lib/chain/client';
import { hexToBytes, parseNetlist } from '@/lib/engine/tap02';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  let body: {
    processor?: string;
    netlistHex?: string;
    nIn?: number;
    nOut?: number;
    account?: string;
  };

  try {
    body = (await req.json()) as typeof body;
  } catch {
    return Response.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const cpu = (body.processor?.trim() || HERO_MINIMAL_TARGET.cpu) as `0x${string}`;
  if (!isAddress(cpu)) {
    return Response.json({ error: 'Invalid processor address.' }, { status: 400 });
  }

  const netlistHex = (body.netlistHex ?? '').trim() as `0x${string}`;
  const nIn = Number(body.nIn);
  const nOut = Number(body.nOut);

  let gateCount = 0;
  try {
    const bytes = hexToBytes(netlistHex);
    const gates = parseNetlist(bytes);
    if (gates.some((g) => g.op !== 0)) {
      return Response.json(
        { error: 'Sequential or REF circuits cannot be taped out via combinational flow.' },
        { status: 400 }
      );
    }
    gateCount = gates.length;
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : 'Invalid netlist hex.' },
      { status: 400 }
    );
  }

  if (!Number.isInteger(nIn) || nIn < 1 || !Number.isInteger(nOut) || nOut < 1) {
    return Response.json({ error: 'Invalid nIn / nOut dimensions.' }, { status: 400 });
  }

  try {
    const fees = await readProcessorFees(cpu);
    const calldata = encodeTapeoutCalldata(netlistHex, nIn, nOut);
    const client = getXLayerClient();
    const gasPrice = await client.getGasPrice();

    const tapeoutFeeWei = BigInt(fees.tapeoutFeeWei);
    const unitPriceWei = BigInt(fees.transistorMintPriceWei);
    const transistorCostWei = unitPriceWei * BigInt(gateCount);

    let gasLimit = 140000n + BigInt(gateCount) * 5000n;
    let gasEstimated = false;

    if (body.account && isAddress(body.account)) {
      try {
        const est = await client.estimateGas({
          account: body.account as `0x${string}`,
          to: cpu,
          data: calldata,
          value: tapeoutFeeWei,
        });
        gasLimit = (est * 120n) / 100n;
        gasEstimated = true;
      } catch {
        // Account may not have minted transistors yet; return conservative buffer
      }
    }

    const networkFeeWei = gasLimit * gasPrice;
    const totalWei = tapeoutFeeWei + transistorCostWei + networkFeeWei;

    return Response.json({
      to: cpu,
      data: calldata,
      value: tapeoutFeeWei.toString(),
      gas: gasLimit.toString(),
      gasPrice: gasPrice.toString(),
      gasEstimated,
      chainId: XLAYER_CHAIN_ID,
      feeBreakdown: {
        processor: cpu,
        transistorToken: fees.transistorToken,
        tapeoutFeeWei: tapeoutFeeWei.toString(),
        transistorCount: gateCount,
        transistorUnitPriceWei: unitPriceWei.toString(),
        transistorCostWei: transistorCostWei.toString(),
        networkFeeWei: networkFeeWei.toString(),
        totalWei: totalWei.toString(),
        remainingSupply: fees.remainingSupply,
        blockNumber: fees.blockNumber,
      },
    });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : 'Failed to read live TapeOut fees.' },
      { status: 503 }
    );
  }
}
