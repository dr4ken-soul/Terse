'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { CandidateStatus, LaneId } from '@/lib/agents/types';
import { XLAYER_CHAIN_ID } from '@/lib/chain/client';

export type WalletState = 'disconnected' | 'connecting' | 'connected' | 'rejected';
export type MotionPref = 'system' | 'reduced' | 'allow';

export type HeaderAgentLane = {
  id: LaneId;
  shortName: string;
  status: CandidateStatus;
};

type EIP1193Provider = {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, listener: (...args: unknown[]) => void) => void;
};

const DEFAULT_LANES: HeaderAgentLane[] = [
  { id: 'a', shortName: 'gpt-oss-120b', status: 'idle' },
  { id: 'b', shortName: 'qwen3.8-27b', status: 'idle' },
  { id: 'c', shortName: 'gpt-oss-20b', status: 'idle' },
];

type AppContextValue = {
  walletState: WalletState;
  walletAddress: `0x${string}` | null;
  walletError: string | null;
  connect: () => Promise<`0x${string}` | null>;
  disconnect: () => void;
  getProvider: () => EIP1193Provider | null;

  motionPref: MotionPref;
  resolvedReducedMotion: boolean;
  toggleReducedMotion: () => void;

  agentLanes: HeaderAgentLane[];
  setAgentLanes: React.Dispatch<React.SetStateAction<HeaderAgentLane[]>>;
  resetAgentLanes: () => void;

  isOnline: boolean;
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [walletState, setWalletState] = useState<WalletState>('disconnected');
  const [walletAddress, setWalletAddress] = useState<`0x${string}` | null>(null);
  const [walletError, setWalletError] = useState<string | null>(null);

  const [osReduced, setOsReduced] = useState(false);
  const [motionPref, setMotionPref] = useState<MotionPref>('system');

  const [agentLanes, setAgentLanes] = useState<HeaderAgentLane[]>(DEFAULT_LANES);
  const [isOnline, setIsOnline] = useState(true);

  const getProvider = useCallback((): EIP1193Provider | null => {
    if (typeof window === 'undefined') return null;
    const eth = (window as unknown as { ethereum?: EIP1193Provider }).ethereum;
    return eth ?? null;
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setOsReduced(mq.matches);
    const onMq = (e: MediaQueryListEvent) => setOsReduced(e.matches);
    mq.addEventListener('change', onMq);

    try {
      const saved = window.localStorage.getItem('terse.motion');
      if (saved === 'reduced' || saved === 'allow' || saved === 'system') {
        setMotionPref(saved);
      }
    } catch {
      // ignore storage failure
    }

    setIsOnline(navigator.onLine);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const provider = getProvider();
    const handleAccounts = (accs: unknown) => {
      const list = Array.isArray(accs) ? accs : [];
      if (list.length > 0 && typeof list[0] === 'string') {
        setWalletAddress(list[0] as `0x${string}`);
        setWalletState('connected');
        setWalletError(null);
      } else {
        setWalletAddress(null);
        setWalletState('disconnected');
      }
    };
    provider?.on?.('accountsChanged', handleAccounts);

    return () => {
      mq.removeEventListener('change', onMq);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      provider?.removeListener?.('accountsChanged', handleAccounts);
    };
  }, [getProvider]);

  const resolvedReducedMotion =
    motionPref === 'reduced' ? true : motionPref === 'allow' ? false : osReduced;

  const toggleReducedMotion = useCallback(() => {
    const next: MotionPref = resolvedReducedMotion ? 'allow' : 'reduced';
    setMotionPref(next);
    try {
      window.localStorage.setItem('terse.motion', next);
    } catch {
      // ignore
    }
  }, [resolvedReducedMotion]);

  const connect = useCallback(async (): Promise<`0x${string}` | null> => {
    const provider = getProvider();
    if (!provider) {
      setWalletState('rejected');
      setWalletError('No EIP-1193 browser wallet detected.');
      return null;
    }

    setWalletState('connecting');
    setWalletError(null);
    try {
      const accs = (await provider.request({ method: 'eth_requestAccounts' })) as string[];
      if (!accs || accs.length === 0) {
        setWalletState('rejected');
        setWalletError('Wallet request rejected');
        return null;
      }

      // Ensure X Layer chain 196 (0xc4)
      const chainHex = '0x' + XLAYER_CHAIN_ID.toString(16);
      try {
        await provider.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId: chainHex }],
        });
      } catch (switchErr: unknown) {
        const code = (switchErr as { code?: number })?.code;
        if (code === 4902) {
          await provider.request({
            method: 'wallet_addEthereumChain',
            params: [
              {
                chainId: chainHex,
                chainName: 'X Layer Mainnet',
                nativeCurrency: { name: 'OKB', symbol: 'OKB', decimals: 18 },
                rpcUrls: ['https://rpc.xlayer.tech'],
                blockExplorerUrls: ['https://www.okx.com/web3/explorer/xlayer'],
              },
            ],
          });
        }
      }

      const addr = accs[0] as `0x${string}`;
      setWalletAddress(addr);
      setWalletState('connected');
      return addr;
    } catch {
      setWalletState('rejected');
      setWalletError('Wallet request rejected');
      return null;
    }
  }, [getProvider]);

  const disconnect = useCallback(() => {
    setWalletAddress(null);
    setWalletState('disconnected');
    setWalletError(null);
  }, []);

  const resetAgentLanes = useCallback(() => {
    setAgentLanes(DEFAULT_LANES);
  }, []);

  return (
    <AppContext.Provider
      value={{
        walletState,
        walletAddress,
        walletError,
        connect,
        disconnect,
        getProvider,
        motionPref,
        resolvedReducedMotion,
        toggleReducedMotion,
        agentLanes,
        setAgentLanes,
        resetAgentLanes,
        isOnline,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
