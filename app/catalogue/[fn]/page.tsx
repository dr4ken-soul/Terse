import React from 'react';
import { notFound } from 'next/navigation';
import censusData from '@/data/census.json';
import { SpecimenDetailClient } from '@/components/catalogue/SpecimenDetailClient';
import { HERO_MINIMAL_TARGET, readProcessorFees } from '@/lib/chain/client';

export const dynamic = 'force-dynamic';

export default async function SpecimenDetailPage({
  params,
}: {
  params: Promise<{ fn: string }>;
}) {
  const { fn } = await params;
  const specimen = censusData.specimens.find((s) => s.slug === fn);
  if (!specimen) notFound();

  let unitPriceWei: string | null = null;
  let priceBlock: number | null = null;
  try {
    const fees = await readProcessorFees(HERO_MINIMAL_TARGET.cpu);
    unitPriceWei = fees.transistorMintPriceWei;
    priceBlock = fees.blockNumber;
  } catch {
    // RPC unavailable
  }

  return (
    <SpecimenDetailClient
      specimen={specimen}
      snapshotBlock={censusData.meta.snapshotBlock}
      transistorUnitPriceWei={unitPriceWei}
      priceBlockNumber={priceBlock}
    />
  );
}
