import fs from 'node:fs';
import path from 'node:path';
import { createWalletClient, http, parseAbi } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import {
  DEFAULT_XLAYER_RPC,
  evalCircuitOnChain,
  getXLayerClient,
  HERO_MINIMAL_TARGET,
  PROCESSOR_ABI,
  readProcessorFees,
  TRANSISTOR_ABI,
  XLAYER_CHAIN_ID,
  xlayerChain,
} from '../lib/chain/client';
import { minimizeNetlist } from '../lib/engine/minimize';
import { parseSpec } from '../lib/engine/spec';
import { buildVerificationRows } from '../lib/engine/truth';

function loadEnvFiles() {
  for (const fname of ['.env', '.env.local']) {
    const p = path.join(process.cwd(), fname);
    if (!fs.existsSync(p)) continue;
    const lines = fs.readFileSync(p, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (!m) continue;
      const key = m[1];
      let val = m[2].trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key] && val) {
        process.env[key] = val;
      }
    }
  }
}

const TRANSISTOR_WRITE_ABI = parseAbi([
  'function mint(uint256 id, uint256 amount) payable',
  'function setApprovalForAll(address operator, bool approved)',
]);

async function main() {
  loadEnvFiles();
  const rawKey = process.env.DEPLOYER_PRIVATE_KEY?.trim();
  if (!rawKey) {
    console.error('DEPLOYER_PRIVATE_KEY is not set in .env or .env.local. Skipping live tape-out transaction.');
    process.exit(1);
  }

  const normalizedKey = (rawKey.startsWith('0x') ? rawKey : `0x${rawKey}`) as `0x${string}`;
  const account = privateKeyToAccount(normalizedKey);
  const rpcUrl = process.env.XLAYER_RPC_URL || DEFAULT_XLAYER_RPC;

  const publicClient = getXLayerClient();
  const chainId = await publicClient.getChainId();
  if (chainId !== XLAYER_CHAIN_ID) {
    throw new Error(`Unexpected chain id ${chainId}; expected ${XLAYER_CHAIN_ID}`);
  }

  const walletClient = createWalletClient({
    account,
    chain: xlayerChain,
    transport: http(rpcUrl),
  });

  // Synthesize & minimize the canonical Payday cap rule for demo tape-out
  const specText = process.argv[2] ?? 'amount:4, limit:4; amount <= limit';
  const parsed = parseSpec(specText);
  if (!parsed.ok) throw new Error(parsed.error.message);

  const plan = buildVerificationRows(parsed.spec.nIn);
  const expected = parsed.spec.evaluateRows(plan.rows);
  const baseline = parsed.spec.synthesizeBaseline('standard');
  const min = minimizeNetlist(
    baseline.gates,
    parsed.spec.nIn,
    parsed.spec.nOut,
    plan.rows,
    expected,
    plan.exhaustive
  );
  if (!min.verification.passed) throw new Error('Minimised circuit failed verification');

  const targetCpu = (process.env.TAPEOUT_CPU?.trim() || HERO_MINIMAL_TARGET.cpu) as `0x${string}`;
  const fees = await readProcessorFees(targetCpu);
  const gatesNeeded = BigInt(min.finalGates);

  const [balance, transistorBal, isApproved] = await Promise.all([
    publicClient.getBalance({ address: account.address }),
    publicClient.readContract({
      address: fees.transistorToken,
      abi: TRANSISTOR_ABI,
      functionName: 'balanceOf',
      args: [account.address, 0n],
    }),
    publicClient.readContract({
      address: fees.transistorToken,
      abi: TRANSISTOR_ABI,
      functionName: 'isApprovedForAll',
      args: [account.address, targetCpu],
    }),
  ]);

  const toMint = transistorBal >= gatesNeeded ? 0n : gatesNeeded - transistorBal;
  if (toMint > BigInt(fees.remainingSupply)) {
    throw new Error(
      `Insufficient transistor supply on ${targetCpu}: need ${toMint}, remaining ${fees.remainingSupply}`
    );
  }

  const mintCost = toMint * BigInt(fees.transistorMintPriceWei);
  const tapeoutFee = BigInt(fees.tapeoutFeeWei);
  const gasBuffer = 600_000n * (await publicClient.getGasPrice());
  const requiredWei = mintCost + tapeoutFee + gasBuffer;

  if (balance < requiredWei) {
    const shortfall = requiredWei - balance;
    console.error(
      `Insufficient funds on ${account.address} (block ${fees.blockNumber}):\n` +
        `  OKB balance: ${balance} wei\n` +
        `  Required (tapeoutFee + mint + gas buffer): ${requiredWei} wei\n` +
        `  Exact OKB shortfall: ${shortfall} wei\n` +
        `  Transistor balance: ${transistorBal} (need ${gatesNeeded}, mint shortfall ${toMint})`
    );
    process.exit(2);
  }

  let nonce = await publicClient.getTransactionCount({ address: account.address });

  if (toMint > 0n) {
    const mintHash = await walletClient.writeContract({
      address: fees.transistorToken,
      abi: TRANSISTOR_WRITE_ABI,
      functionName: 'mint',
      args: [0n, toMint],
      value: mintCost,
      nonce: nonce++,
    });
    await publicClient.waitForTransactionReceipt({ hash: mintHash });
  }

  if (!isApproved) {
    const appHash = await walletClient.writeContract({
      address: fees.transistorToken,
      abi: TRANSISTOR_WRITE_ABI,
      functionName: 'setApprovalForAll',
      args: [targetCpu, true],
      nonce: nonce++,
    });
    await publicClient.waitForTransactionReceipt({ hash: appHash });
  }

  const nextIdBefore = await publicClient.readContract({
    address: targetCpu,
    abi: PROCESSOR_ABI,
    functionName: 'nextId',
  });

  const gasEst = await publicClient.estimateContractGas({
    account,
    address: targetCpu,
    abi: PROCESSOR_ABI,
    functionName: 'tapeout',
    args: [min.netlistHex, parsed.spec.nIn, parsed.spec.nOut],
    value: tapeoutFee,
  });

  const txHash = await walletClient.writeContract({
    address: targetCpu,
    abi: PROCESSOR_ABI,
    functionName: 'tapeout',
    args: [min.netlistHex, parsed.spec.nIn, parsed.spec.nOut],
    value: tapeoutFee,
    gas: (gasEst * 125n) / 100n,
    nonce,
  });

  const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
  const circuitId = Number(nextIdBefore);
  const evalRes = await evalCircuitOnChain(
    targetCpu,
    circuitId,
    parsed.spec.nIn,
    parsed.spec.nOut,
    plan.rows[0],
    Number(receipt.blockNumber)
  );

  console.log(
    JSON.stringify(
      {
        status: receipt.status,
        txHash,
        blockNumber: Number(receipt.blockNumber),
        processor: targetCpu,
        circuitId,
        gates: min.finalGates,
        evalSample: evalRes.output.toString(),
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
