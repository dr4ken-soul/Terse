import { createPublicClient, defineChain, encodeFunctionData, http, parseAbi } from 'viem';
import { Gate, hexToBytes, NetlistParseError, packBitsLsbFirst, parseNetlist, unpackBitsLsbFirst, bytesToHex } from '../engine/tap02';

export const XLAYER_CHAIN_ID = 196;
export const DEFAULT_XLAYER_RPC = 'https://rpc.xlayer.tech';
export const XLAYER_EXPLORER_TX = 'https://www.okx.com/web3/explorer/xlayer/tx/';

export const FACTORY_ADDRESS = '0x1f09DAeFA827f02CBb40967cc91b259763760761' as const;
export const MARKET_ADDRESS = '0xd89f358c48a7B632c9845af2a02A32eB90DD75DB' as const;
export const REF_CPU_ADDRESS = '0x839bdD6fa7A66416A609A735e11DE5411B98574e' as const;

export const HERO_DEPLOYED_TARGET = {
  cpu: '0xb4b64d0270040e67a71d23d50a726d033cb0384a' as const,
  id: 1n,
};

export const HERO_MINIMAL_TARGET = {
  cpu: '0xeab9f1fba310dbfd80cd2090679c80f155257f88' as const,
  id: 6n,
};

export const xlayerChain = defineChain({
  id: XLAYER_CHAIN_ID,
  name: 'X Layer Mainnet',
  nativeCurrency: { name: 'OKB', symbol: 'OKB', decimals: 18 },
  rpcUrls: {
    default: { http: [DEFAULT_XLAYER_RPC] },
  },
  blockExplorers: {
    default: { name: 'OKLink X Layer', url: 'https://www.okx.com/web3/explorer/xlayer' },
  },
});

export const FACTORY_ABI = parseAbi([
  'function cpuCount() view returns (uint256)',
  'function cpus(uint256) view returns (address)',
  'function deployFee() view returns (uint256)',
  'function protocolFee() view returns (uint256)',
  'function bem() view returns (address)',
  'function owner() view returns (address)',
]);

export const PROCESSOR_ABI = parseAbi([
  'function circuitInfo(uint256) view returns (uint256 nIn, uint256 nOut, uint256 nState, uint256 gates)',
  'function netlist(uint256) view returns (bytes)',
  'function eval(uint256,bytes) view returns (bytes)',
  'function nextId() view returns (uint256)',
  'function TAPEOUT_FEE() view returns (uint256)',
  'function transistors() view returns (address)',
  'function tapeout(bytes netlist, uint32 nIn, uint32 nOut) payable returns (uint256)',
]);

export const TRANSISTOR_ABI = parseAbi([
  'function mintPrice() view returns (uint256)',
  'function minted() view returns (uint256)',
  'function supplyCap() view returns (uint256)',
  'function balanceOf(address,uint256) view returns (uint256)',
  'function isApprovedForAll(address,address) view returns (bool)',
]);

export function getXLayerClient() {
  const raw = (process.env.XLAYER_RPC_URL ?? '').replace(/^\uFEFF/, '').trim();
  const url = raw || DEFAULT_XLAYER_RPC;
  return createPublicClient({
    chain: xlayerChain,
    transport: http(url, { timeout: 15_000, retryCount: 2 }),
  });
}

export class ChainReadError extends Error {
  readonly code: 'NO_CIRCUIT' | 'NETLIST_UNAVAILABLE' | 'EVAL_REVERTED' | 'RPC_ERROR';
  constructor(
    code: 'NO_CIRCUIT' | 'NETLIST_UNAVAILABLE' | 'EVAL_REVERTED' | 'RPC_ERROR',
    message: string
  ) {
    super(message);
    this.name = 'ChainReadError';
    this.code = code;
  }
}

export type CircuitReadResult = {
  cpu: `0x${string}`;
  id: number;
  blockNumber: number;
  nIn: number;
  nOut: number;
  nState: number;
  gatesCount: number;
  netlistHex: `0x${string}`;
  parsedGates: Gate[];
};

export async function readCircuitFromChain(
  cpu: `0x${string}`,
  id: number
): Promise<CircuitReadResult> {
  const client = getXLayerClient();
  let blockNumber: bigint;
  try {
    blockNumber = await client.getBlockNumber();
  } catch (err) {
    throw new ChainReadError('RPC_ERROR', err instanceof Error ? err.message : 'X Layer RPC unreachable');
  }

  let nextIdVal: bigint;
  try {
    nextIdVal = await client.readContract({
      address: cpu,
      abi: PROCESSOR_ABI,
      functionName: 'nextId',
      blockNumber,
    });
  } catch {
    throw new ChainReadError('NO_CIRCUIT', 'No circuit at that ID');
  }

  if (id < 1 || BigInt(id) >= nextIdVal) {
    throw new ChainReadError('NO_CIRCUIT', 'No circuit at that ID');
  }

  let info: readonly [bigint, bigint, bigint, bigint];
  try {
    info = await client.readContract({
      address: cpu,
      abi: PROCESSOR_ABI,
      functionName: 'circuitInfo',
      args: [BigInt(id)],
      blockNumber,
    });
  } catch {
    throw new ChainReadError('NO_CIRCUIT', 'No circuit at that ID');
  }

  let rawNetlist: `0x${string}`;
  try {
    rawNetlist = await client.readContract({
      address: cpu,
      abi: PROCESSOR_ABI,
      functionName: 'netlist',
      args: [BigInt(id)],
      blockNumber,
    });
  } catch {
    throw new ChainReadError('NETLIST_UNAVAILABLE', 'Netlist unavailable');
  }

  if (!rawNetlist || rawNetlist === '0x') {
    throw new ChainReadError('NETLIST_UNAVAILABLE', 'Netlist unavailable');
  }

  let parsedGates: Gate[];
  try {
    const bytes = hexToBytes(rawNetlist);
    parsedGates = parseNetlist(bytes);
  } catch (err) {
    if (err instanceof NetlistParseError) {
      throw new ChainReadError('NETLIST_UNAVAILABLE', `Netlist parse failed: ${err.message}`);
    }
    throw new ChainReadError('NETLIST_UNAVAILABLE', 'Netlist unavailable');
  }

  return {
    cpu,
    id,
    blockNumber: Number(blockNumber),
    nIn: Number(info[0]),
    nOut: Number(info[1]),
    nState: Number(info[2]),
    gatesCount: Number(info[3]),
    netlistHex: bytesToHex(hexToBytes(rawNetlist)),
    parsedGates,
  };
}

export async function evalCircuitOnChain(
  cpu: `0x${string}`,
  id: number,
  nIn: number,
  nOut: number,
  row: bigint,
  blockNumber?: number
): Promise<{ output: bigint; rawHex: `0x${string}`; blockNumber: number }> {
  const client = getXLayerClient();
  const bn = blockNumber ? BigInt(blockNumber) : await client.getBlockNumber();
  const inputBytes = packBitsLsbFirst(row, nIn);

  try {
    const res = await client.readContract({
      address: cpu,
      abi: PROCESSOR_ABI,
      functionName: 'eval',
      args: [BigInt(id), inputBytes],
      blockNumber: bn,
    });
    const outBytes = hexToBytes(res);
    return {
      output: unpackBitsLsbFirst(outBytes, nOut),
      rawHex: res,
      blockNumber: Number(bn),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const shortReason = msg.split('\n')[0].slice(0, 140);
    throw new ChainReadError('EVAL_REVERTED', `eval() reverted: ${shortReason}`);
  }
}

export type ProcessorFeeQuote = {
  cpu: `0x${string}`;
  transistorToken: `0x${string}`;
  tapeoutFeeWei: string;
  transistorMintPriceWei: string;
  minted: string;
  supplyCap: string;
  remainingSupply: string;
  blockNumber: number;
};

export async function readProcessorFees(cpu: `0x${string}`): Promise<ProcessorFeeQuote> {
  const client = getXLayerClient();
  const bn = await client.getBlockNumber();

  const [tapeoutFee, transistorToken] = await Promise.all([
    client.readContract({
      address: cpu,
      abi: PROCESSOR_ABI,
      functionName: 'TAPEOUT_FEE',
      blockNumber: bn,
    }),
    client.readContract({
      address: cpu,
      abi: PROCESSOR_ABI,
      functionName: 'transistors',
      blockNumber: bn,
    }),
  ]);

  const [mintPrice, minted, supplyCap] = await Promise.all([
    client.readContract({
      address: transistorToken,
      abi: TRANSISTOR_ABI,
      functionName: 'mintPrice',
      blockNumber: bn,
    }),
    client.readContract({
      address: transistorToken,
      abi: TRANSISTOR_ABI,
      functionName: 'minted',
      blockNumber: bn,
    }),
    client.readContract({
      address: transistorToken,
      abi: TRANSISTOR_ABI,
      functionName: 'supplyCap',
      blockNumber: bn,
    }),
  ]);

  const remaining = supplyCap > minted ? supplyCap - minted : 0n;

  return {
    cpu,
    transistorToken,
    tapeoutFeeWei: tapeoutFee.toString(),
    transistorMintPriceWei: mintPrice.toString(),
    minted: minted.toString(),
    supplyCap: supplyCap.toString(),
    remainingSupply: remaining.toString(),
    blockNumber: Number(bn),
  };
}

export function encodeTapeoutCalldata(
  netlistHex: `0x${string}`,
  nIn: number,
  nOut: number
): `0x${string}` {
  return encodeFunctionData({
    abi: PROCESSOR_ABI,
    functionName: 'tapeout',
    args: [netlistHex, nIn, nOut],
  });
}
