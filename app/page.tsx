import React from 'react';
import { ArenaClient, HeroData } from '@/components/arena/ArenaClient';
import {
  HERO_DEPLOYED_TARGET,
  HERO_MINIMAL_TARGET,
  readCircuitFromChain,
  readProcessorFees,
} from '@/lib/chain/client';

export const dynamic = 'force-dynamic';

async function loadHeroData(): Promise<HeroData> {
  const [deployedRes, minimalRes, feesRes] = await Promise.allSettled([
    readCircuitFromChain(HERO_DEPLOYED_TARGET.cpu, Number(HERO_DEPLOYED_TARGET.id)),
    readCircuitFromChain(HERO_MINIMAL_TARGET.cpu, Number(HERO_MINIMAL_TARGET.id)),
    readProcessorFees(HERO_MINIMAL_TARGET.cpu),
  ]);

  const deployed: HeroData['deployed'] =
    deployedRes.status === 'fulfilled'
      ? {
          available: true,
          cpu: deployedRes.value.cpu,
          id: deployedRes.value.id,
          gates: deployedRes.value.gatesCount,
          nIn: deployedRes.value.nIn,
          nOut: deployedRes.value.nOut,
          blockNumber: deployedRes.value.blockNumber,
          netlistHex: deployedRes.value.netlistHex,
        }
      : {
          available: false,
          cpu: HERO_DEPLOYED_TARGET.cpu,
          id: Number(HERO_DEPLOYED_TARGET.id),
          errorClass: deployedRes.reason instanceof Error ? deployedRes.reason.message : 'Unavailable',
        };

  const minimal: HeroData['minimal'] =
    minimalRes.status === 'fulfilled'
      ? {
          available: true,
          cpu: minimalRes.value.cpu,
          id: minimalRes.value.id,
          gates: minimalRes.value.gatesCount,
          nIn: minimalRes.value.nIn,
          nOut: minimalRes.value.nOut,
          blockNumber: minimalRes.value.blockNumber,
          netlistHex: minimalRes.value.netlistHex,
        }
      : {
          available: false,
          cpu: HERO_MINIMAL_TARGET.cpu,
          id: Number(HERO_MINIMAL_TARGET.id),
          errorClass: minimalRes.reason instanceof Error ? minimalRes.reason.message : 'Unavailable',
        };

  const fees: HeroData['fees'] =
    feesRes.status === 'fulfilled'
      ? {
          available: true,
          transistorMintPriceWei: feesRes.value.transistorMintPriceWei,
          tapeoutFeeWei: feesRes.value.tapeoutFeeWei,
          blockNumber: feesRes.value.blockNumber,
        }
      : {
          available: false,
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

  return { deployed, minimal, fees, gateSaving, okbSavingWei };
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ spec?: string }>;
}) {
  const [hero, sp] = await Promise.all([loadHeroData(), searchParams]);
  const hasGroqKey = Boolean(process.env.GROQ_API_KEY);

  return (
    <ArenaClient
      initialHero={hero}
      hasGroqKey={hasGroqKey}
      initialSpec={typeof sp.spec === 'string' ? sp.spec : ''}
    />
  );
}
