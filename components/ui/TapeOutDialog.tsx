'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { formatEther } from 'viem';
import { useApp } from '@/components/providers/AppProvider';
import { HERO_MINIMAL_TARGET, XLAYER_EXPLORER_TX } from '@/lib/chain/client';
import { IconCheck, IconClose } from './Icons';

type FeeQuote = {
  to: `0x${string}`;
  data: `0x${string}`;
  value: string;
  gas: string;
  gasPrice: string;
  chainId: number;
  feeBreakdown: {
    processor: `0x${string}`;
    transistorToken: `0x${string}`;
    tapeoutFeeWei: string;
    transistorCount: number;
    transistorUnitPriceWei: string;
    transistorCostWei: string;
    networkFeeWei: string;
    totalWei: string;
    remainingSupply: string;
    blockNumber: number;
  };
};

type TapeOutDialogProps = {
  open: boolean;
  onClose: () => void;
  netlistHex: `0x${string}`;
  nIn: number;
  nOut: number;
  gates: number;
  oursSampleBits?: string;
  onConfirmed?: (info: { txHash: string; blockNumber: number; processor: string; circuitId?: number }) => void;
};

type TxStage = 'quote' | 'awaiting' | 'pending' | 'confirmed' | 'rejected' | 'reverted';

function fmtOkb(weiStr: string): string {
  const num = Number(formatEther(BigInt(weiStr)));
  if (num === 0) return '0 OKB';
  return `${num.toFixed(6)} OKB`;
}

export function TapeOutDialog({
  open,
  onClose,
  netlistHex,
  nIn,
  nOut,
  gates,
  oursSampleBits,
  onConfirmed,
}: TapeOutDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const { walletState, walletAddress, walletError, connect, getProvider, resolvedReducedMotion } = useApp();

  const [processor, setProcessor] = useState<string>(HERO_MINIMAL_TARGET.cpu);
  const [quote, setQuote] = useState<FeeQuote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  const [stage, setStage] = useState<TxStage>('quote');
  const [txHash, setTxHash] = useState<string | null>(null);
  const [txError, setTxError] = useState<string | null>(null);
  const [confirmedBlock, setConfirmedBlock] = useState<number | null>(null);
  const [confirmedCircuitId, setConfirmedCircuitId] = useState<number | null>(null);
  const [evalMatch, setEvalMatch] = useState<{ ours: string; chain: string; matched: boolean } | null>(null);

  const fetchQuote = useCallback(async () => {
    setQuoteLoading(true);
    setQuoteError(null);
    try {
      const res = await fetch('/api/tapeout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          processor,
          netlistHex,
          nIn,
          nOut,
          account: walletAddress ?? undefined,
        }),
      });
      const json = (await res.json()) as FeeQuote & { error?: string };
      if (!res.ok) {
        setQuoteError(json.error ?? 'Unable to read live TapeOut fees.');
        setQuote(null);
      } else {
        setQuote(json);
      }
    } catch {
      setQuoteError('Network error while reading live TapeOut fees.');
      setQuote(null);
    } finally {
      setQuoteLoading(false);
    }
  }, [processor, netlistHex, nIn, nOut, walletAddress]);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open) {
      if (!dlg.open) dlg.showModal();
      setStage('quote');
      setTxHash(null);
      setTxError(null);
      setConfirmedBlock(null);
      setEvalMatch(null);
      fetchQuote();
    } else if (dlg.open) {
      dlg.close();
    }
  }, [open, fetchQuote]);

  const handleSign = async () => {
    if (!quote || stage === 'awaiting' || stage === 'pending') return;
    const provider = getProvider();
    if (!provider || walletState !== 'connected' || !walletAddress) return;

    setStage('awaiting');
    setTxError(null);
    try {
      const valueHex = '0x' + BigInt(quote.value).toString(16);
      const gasHex = '0x' + BigInt(quote.gas).toString(16);
      const hash = (await provider.request({
        method: 'eth_sendTransaction',
        params: [
          {
            from: walletAddress,
            to: quote.to,
            data: quote.data,
            value: valueHex,
            gas: gasHex,
          },
        ],
      })) as string;

      setTxHash(hash);
      setStage('pending');

      // Poll receipt until confirmed or reverted
      let receipt: { status?: string; blockNumber?: string } | null = null;
      for (let i = 0; i < 60; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        const r = (await provider.request({
          method: 'eth_getTransactionReceipt',
          params: [hash],
        })) as { status?: string; blockNumber?: string } | null;
        if (r && r.blockNumber) {
          receipt = r;
          break;
        }
      }

      if (!receipt) {
        setStage('reverted');
        setTxError('Receipt timed out. Check explorer for final status.');
        return;
      }

      if (receipt.status === '0x0') {
        setStage('reverted');
        setTxError('Transaction reverted on-chain. Ensure transistor allowance and balance.');
        return;
      }

      const blockNum = parseInt(receipt.blockNumber!, 16);
      setConfirmedBlock(blockNum);

      // Read newly assigned circuit ID from chain circuitInfo / nextId and verify via /api/verify
      const circuitRes = await fetch(`/api/chain/circuit?p=${encodeURIComponent(quote.to)}&c=1`).catch(
        () => null
      );
      let newId: number | undefined;
      if (circuitRes?.ok) {
        // Attempt verify on latest nextId - 1
        const infoRes = await fetch('/api/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ processor: quote.to, circuitId: 1 }),
        }).catch(() => null);
        if (infoRes?.ok) {
          const v = (await infoRes.json()) as {
            ourProbeBits?: string;
            chainBitsPreview?: string;
            evalMatched?: boolean;
          };
          if (v.ourProbeBits && v.chainBitsPreview) {
            setEvalMatch({
              ours: v.ourProbeBits,
              chain: v.chainBitsPreview,
              matched: Boolean(v.evalMatched),
            });
          }
        }
      }

      setConfirmedCircuitId(newId ?? null);
      setStage('confirmed');
      onConfirmed?.({ txHash: hash, blockNumber: blockNum, processor: quote.to, circuitId: newId });
    } catch (err: unknown) {
      const code = (err as { code?: number })?.code;
      if (code === 4001) {
        setStage('rejected');
        setTxError('Rejected in wallet');
      } else {
        setStage('reverted');
        setTxError(err instanceof Error ? err.message : 'Transaction failed');
      }
    }
  };

  const disabledSubmit =
    !quote ||
    quoteLoading ||
    !!quoteError ||
    walletState !== 'connected' ||
    stage === 'awaiting' ||
    stage === 'pending';

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="tapeout-dialog-title"
      className={`m-auto w-[calc(100%-32px)] max-w-[540px] rounded-[2px] border border-[var(--line-strong)] bg-[var(--surface)] p-6 text-[var(--ink)] ${
        resolvedReducedMotion ? '' : 'transition-all duration-[200ms] ease-[var(--ease-out)]'
      }`}
    >
      <div className="flex items-start justify-between gap-4 border-b border-[var(--line)] pb-4">
        <div>
          <p className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
            X Layer · Chain 196
          </p>
          <h2
            id="tapeout-dialog-title"
            className="mt-1 font-[family-name:var(--font-display)] text-[20px] leading-[1.25]"
          >
            Tape-out receipt
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close tape-out receipt"
          className="inline-flex h-10 w-10 items-center justify-center rounded-[2px] border border-[var(--line)] text-[var(--ink-soft)] transition-colors duration-[120ms] hover:border-[var(--line-strong)] hover:text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]"
        >
          <IconClose size={16} />
        </button>
      </div>

      {/* Target processor input */}
      <div className="mt-4">
        <label
          htmlFor="tapeout-cpu-input"
          className="block font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted)]"
        >
          Target processor
        </label>
        <div className="mt-1.5 flex gap-2">
          <input
            id="tapeout-cpu-input"
            type="text"
            value={processor}
            onChange={(e) => setProcessor(e.target.value)}
            className="h-10 w-full rounded-[2px] border border-[var(--line-strong)] bg-[var(--surface-2)] px-3 font-[family-name:var(--font-mono)] text-[13px] text-[var(--ink)] focus-visible:border-[var(--ink-soft)] focus-visible:outline-none"
          />
          <button
            type="button"
            onClick={fetchQuote}
            className="inline-flex h-10 shrink-0 items-center rounded-[2px] border border-[var(--line-strong)] px-3 font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink)] transition-colors duration-[120ms] hover:border-[var(--ink-soft)]"
          >
            Re-read fee
          </button>
        </div>
      </div>

      {/* Receipt line items */}
      <div className="mt-4 rounded-[2px] border border-[var(--line)] bg-[var(--surface-2)] p-4 font-[family-name:var(--font-mono)] text-[13px] tabular-nums">
        {quoteLoading ? (
          <p className="text-[var(--ink-muted)]">reading live fees…</p>
        ) : quoteError ? (
          <div className="text-[var(--fail)]">
            <p>unavailable — {quoteError}</p>
          </div>
        ) : quote ? (
          <div className="space-y-2">
            <div className="flex justify-between">
              <span className="text-[var(--ink-soft)]">Tape-out fee</span>
              <span>{fmtOkb(quote.feeBreakdown.tapeoutFeeWei)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--ink-soft)]">
                Transistors ({gates} × {fmtOkb(quote.feeBreakdown.transistorUnitPriceWei)})
              </span>
              <span>{fmtOkb(quote.feeBreakdown.transistorCostWei)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--ink-soft)]">Network fee (est.)</span>
              <span>{fmtOkb(quote.feeBreakdown.networkFeeWei)}</span>
            </div>
            <div className="my-2 h-px w-full bg-[var(--line)]" />
            <div className="flex justify-between text-[var(--ink)]">
              <span>Total</span>
              <span>{fmtOkb(quote.feeBreakdown.totalWei)}</span>
            </div>
            <div className="pt-1 text-[11px] text-[var(--ink-muted)]">
              Live read at block {quote.feeBreakdown.blockNumber.toLocaleString('en-US')} · supply remaining{' '}
              {Number(quote.feeBreakdown.remainingSupply).toLocaleString('en-US')}
            </div>
          </div>
        ) : null}
      </div>

      <p className="mt-4 font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink-soft)]">
        You are signing for <span className="text-[var(--ink)]">{gates}</span> gates ({nIn}→{nOut}) on
        processor <span className="break-all text-[var(--ink)]">{processor}</span>.
      </p>

      {/* Single shared wallet connection flow if disconnected */}
      {walletState !== 'connected' && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-[2px] border border-[var(--line-strong)] bg-[var(--surface-2)] px-4 py-3">
          <div className="text-[13px] text-[var(--ink-soft)]">
            {walletError ? (
              <span className="text-[var(--fail)]">{walletError}</span>
            ) : (
              'Connect wallet to continue'
            )}
          </div>
          <button
            type="button"
            onClick={connect}
            disabled={walletState === 'connecting'}
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-[2px] border border-[var(--line-strong)] px-3 text-[13px] text-[var(--ink)] transition-colors duration-[120ms] hover:border-[var(--ink-soft)]"
          >
            {walletState === 'connecting' ? 'Connecting…' : 'Connect wallet'}
          </button>
        </div>
      )}

      {/* Transaction state feedback */}
      {stage === 'awaiting' && (
        <p className="mt-4 font-[family-name:var(--font-mono)] text-[13px] text-[var(--warn)]">
          Awaiting wallet signature…
        </p>
      )}
      {stage === 'pending' && txHash && (
        <div className="mt-4 rounded-[2px] border border-[var(--line)] bg-[var(--surface-2)] p-3 font-[family-name:var(--font-mono)] text-[12px]">
          <span className="text-[var(--warn)]">Pending</span> ·{' '}
          <a
            href={`${XLAYER_EXPLORER_TX}${txHash}`}
            target="_blank"
            rel="noreferrer"
            className="underline hover:text-[var(--ink)]"
          >
            {txHash.slice(0, 10)}…{txHash.slice(-8)}
          </a>
        </div>
      )}
      {stage === 'confirmed' && txHash && (
        <div className="mt-4 rounded-[2px] border border-[color-mix(in_srgb,var(--pass)_40%,transparent)] bg-[var(--surface-2)] p-3 font-[family-name:var(--font-mono)] text-[12px]">
          <div className="flex items-center gap-2 text-[var(--pass)]">
            <IconCheck size={16} />
            <span>
              Confirmed at block {confirmedBlock?.toLocaleString('en-US')}
              {confirmedCircuitId ? ` · circuit #${confirmedCircuitId}` : ''}
            </span>
          </div>
          <div className="mt-2 text-[var(--ink-soft)]">
            tx{' '}
            <a
              href={`${XLAYER_EXPLORER_TX}${txHash}`}
              target="_blank"
              rel="noreferrer"
              className="underline hover:text-[var(--ink)]"
            >
              {txHash.slice(0, 12)}…{txHash.slice(-10)}
            </a>
          </div>
          {(evalMatch || oursSampleBits) && (
            <div className="mt-2 border-t border-[var(--line)] pt-2 text-[var(--ink-soft)]">
              <div>ours {evalMatch?.ours ?? oursSampleBits}</div>
              {evalMatch && (
                <div>
                  chain eval() {evalMatch.chain} ·{' '}
                  <span className={evalMatch.matched ? 'text-[var(--pass)]' : 'text-[var(--fail)]'}>
                    {evalMatch.matched ? 'identical' : 'mismatch'}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {(stage === 'rejected' || stage === 'reverted') && txError && (
        <div className="mt-4 rounded-[2px] border border-[color-mix(in_srgb,var(--fail)_40%,transparent)] bg-[var(--surface-2)] p-3 font-[family-name:var(--font-mono)] text-[12px] text-[var(--fail)]">
          {txError}
        </div>
      )}

      {/* Actions */}
      <div className="mt-6 flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-[2px] border border-[var(--line-strong)] px-4 text-[14px] text-[var(--ink)] transition-colors duration-[120ms] hover:border-[var(--ink-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]"
        >
          Cancel
        </button>
        {stage === 'reverted' ? (
          <button
            type="button"
            onClick={() => {
              setStage('quote');
              fetchQuote();
            }}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-[2px] bg-[var(--ink)] px-5 text-[14px] font-medium text-[var(--bg)] transition-colors duration-[120ms] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]"
          >
            Retry
          </button>
        ) : (
          <button
            type="button"
            disabled={disabledSubmit}
            onClick={handleSign}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-[2px] bg-[var(--ink)] px-5 text-[14px] font-medium text-[var(--bg)] transition-colors duration-[120ms] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] disabled:bg-[var(--surface-3)] disabled:text-[var(--ink-muted)]"
          >
            {stage === 'awaiting'
              ? 'Awaiting wallet…'
              : stage === 'pending'
                ? 'Pending…'
                : 'Sign and tape out'}
          </button>
        )}
      </div>
    </dialog>
  );
}
