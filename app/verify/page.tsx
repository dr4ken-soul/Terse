import React from 'react';
import { VerifyClient } from '@/components/verify/VerifyClient';

export const dynamic = 'force-dynamic';

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ p?: string; c?: string }>;
}) {
  const sp = await searchParams;
  return (
    <VerifyClient
      initialProcessor={typeof sp.p === 'string' ? sp.p : ''}
      initialCircuitId={typeof sp.c === 'string' ? sp.c : ''}
    />
  );
}
