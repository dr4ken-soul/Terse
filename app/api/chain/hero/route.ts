import {
  HERO_DEPLOYED_TARGET,
  HERO_MINIMAL_TARGET,
  readCircuitFromChain,
  readProcessorFees,
} from '@/lib/chain/client';

export const dynamic = 'force-dynamic';

export async function GET() {
  const [deployedRes, minimalRes, feesRes] = await Promise.allSettled([
    readCircuitFromChain(HERO_DEPLOYED_TARGET.cpu, Number(HERO_DEPLOYED_TARGET.id)),
    readCircuitFromChain(HERO_MINIMAL_TARGET.cpu, Number(HERO_MINIMAL_TARGET.id)),
    readProcessorFees(HERO_MINIMAL_TARGET.cpu),
  ]);

  const deployed =
    deployedRes.status === 'fulfilled'
      ? {
          available: true as const,
          cpu: deployedRes.value.cpu,
          id: deployedRes.value.id,
          gates: deployedRes.value.gatesCount,
          nIn: deployedRes.value.nIn,
          nOut: deployedRes.value.nOut,
          blockNumber: deployedRes.value.blockNumber,
          netlistHex: deployedRes.value.netlistHex,
        }
      : {
          available: false as const,
          cpu: HERO_DEPLOYED_TARGET.cpu,
          id: Number(HERO_DEPLOYED_TARGET.id),
          errorClass: deployedRes.reason instanceof Error ? deployedRes.reason.message : 'Unavailable',
        };

  const minimal =
    minimalRes.status === 'fulfilled'
      ? {
          available: true as const,
          cpu: minimalRes.value.cpu,
          id: minimalRes.value.id,
          gates: minimalRes.value.gatesCount,
          nIn: minimalRes.value.nIn,
          nOut: minimalRes.value.nOut,
          blockNumber: minimalRes.value.blockNumber,
          netlistHex: minimalRes.value.netlistHex,
        }
      : {
          available: false as const,
          cpu: HERO_MINIMAL_TARGET.cpu,
          id: Number(HERO_MINIMAL_TARGET.id),
          errorClass: minimalRes.reason instanceof Error ? minimalRes.reason.message : 'Unavailable',
        };

  const fees =
    feesRes.status === 'fulfilled'
      ? {
          available: true as const,
          ...feesRes.value,
        }
      : {
          available: false as const,
          errorClass: feesRes.reason instanceof Error ? feesRes.reason.message : 'Unavailable',
        };

  let gateSaving: number | null = null;
  let okbSavingWei: string | null = null;
  if (deployed.available && minimal.available) {
    gateSaving = deployed.gates - minimal.gates;
    if (fees.available) {
      okbSavingWei = (BigInt(gateSaving) * BigInt(fees.transistorMintPriceWei)).toString();
    }
  }

  return Response.json({
    deployed,
    minimal,
    fees,
    gateSaving,
    okbSavingWei,
  });
}
