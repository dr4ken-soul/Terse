import fs from 'node:fs';
import path from 'node:path';
import { getXLayerClient, PROCESSOR_ABI, TRANSISTOR_ABI } from '../lib/chain/client';

async function main() {
  const cpusPath = path.join(process.cwd(), 'reference', 'census', 'cpus.json');
  const cpusData = JSON.parse(fs.readFileSync(cpusPath, 'utf8')) as { cpus: string[]; next: number[] };
  const client = getXLayerClient();
  const blockNumber = await client.getBlockNumber();

  // Scan top active processors (plus canonical ones) for viable transistor supply and unit price
  const candidates = cpusData.cpus
    .map((cpu, idx) => ({ cpu: cpu as `0x${string}`, circuits: Math.max(0, (cpusData.next[idx] ?? 0) - 1) }))
    .filter((x) => x.circuits > 0)
    .sort((a, b) => b.circuits - a.circuits)
    .slice(0, 10);

  const shortlist: Array<{
    cpu: string;
    nextId: number;
    tapeoutFeeWei: string;
    transistorToken: string;
    mintPriceWei: string;
    minted: string;
    supplyCap: string;
    remainingSupply: string;
    blockNumber: number;
  }> = [];

  for (const item of candidates) {
    try {
      const [nextId, tapeoutFee, transistorToken] = await Promise.all([
        client.readContract({ address: item.cpu, abi: PROCESSOR_ABI, functionName: 'nextId', blockNumber }),
        client.readContract({ address: item.cpu, abi: PROCESSOR_ABI, functionName: 'TAPEOUT_FEE', blockNumber }),
        client.readContract({ address: item.cpu, abi: PROCESSOR_ABI, functionName: 'transistors', blockNumber }),
      ]);
      const [mintPrice, minted, supplyCap] = await Promise.all([
        client.readContract({ address: transistorToken, abi: TRANSISTOR_ABI, functionName: 'mintPrice', blockNumber }),
        client.readContract({ address: transistorToken, abi: TRANSISTOR_ABI, functionName: 'minted', blockNumber }),
        client.readContract({ address: transistorToken, abi: TRANSISTOR_ABI, functionName: 'supplyCap', blockNumber }),
      ]);
      const remaining = supplyCap > minted ? supplyCap - minted : 0n;
      if (remaining > 0n) {
        shortlist.push({
          cpu: item.cpu,
          nextId: Number(nextId),
          tapeoutFeeWei: tapeoutFee.toString(),
          transistorToken,
          mintPriceWei: mintPrice.toString(),
          minted: minted.toString(),
          supplyCap: supplyCap.toString(),
          remainingSupply: remaining.toString(),
          blockNumber: Number(blockNumber),
        });
      }
    } catch {
      // Skip non-standard processor
    }
  }

  shortlist.sort((a, b) => {
    const costA = BigInt(a.tapeoutFeeWei) + BigInt(a.mintPriceWei);
    const costB = BigInt(b.tapeoutFeeWei) + BigInt(b.mintPriceWei);
    return costA < costB ? -1 : costA > costB ? 1 : 0;
  });

  const outPath = path.join(process.cwd(), 'tapeout-targets.json');
  fs.writeFileSync(outPath, JSON.stringify({ blockNumber: Number(blockNumber), targets: shortlist }, null, 2));
  console.log(`Wrote tapeout-targets.json with ${shortlist.length} viable targets at block ${blockNumber}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
