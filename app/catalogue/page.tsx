import React, { Suspense } from 'react';
import censusData from '@/data/census.json';
import { CatalogueClient } from '@/components/catalogue/CatalogueClient';
import { HERO_MINIMAL_TARGET, readProcessorFees } from '@/lib/chain/client';

export const dynamic = 'force-dynamic';

export default async function CataloguePage() {
  let unitPriceWei: string | null = null;
  let priceBlock: number | null = null;
  try {
    const fees = await readProcessorFees(HERO_MINIMAL_TARGET.cpu);
    unitPriceWei = fees.transistorMintPriceWei;
    priceBlock = fees.blockNumber;
  } catch {
    // Live OKB conversion omitted if RPC is unreachable
  }

  return (
    <Suspense fallback={<div className="font-[family-name:var(--font-mono)] text-[13px] text-[var(--ink-muted)]">Loading catalogue…</div>}>
      <CatalogueClient
        meta={censusData.meta}
        specimens={censusData.specimens}
        transistorUnitPriceWei={unitPriceWei}
        priceBlockNumber={priceBlock}
      />
    </Suspense>
  );
}
