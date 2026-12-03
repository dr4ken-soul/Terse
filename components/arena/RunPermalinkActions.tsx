'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { IconCopy } from '@/components/ui/Icons';

export function RunPermalinkActions({ specText }: { specText: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(window.location.href);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
        className="inline-flex h-10 items-center gap-2 rounded-[2px] border border-[var(--line-strong)] px-3 font-[family-name:var(--font-mono)] text-[12px] text-[var(--ink)] transition-colors duration-[120ms] hover:border-[var(--ink-soft)]"
      >
        <IconCopy size={16} className="h-3.5 w-3.5" />
        <span>{copied ? 'Copied link' : 'Copy link'}</span>
      </button>
      <Link
        href={`/?spec=${encodeURIComponent(specText)}`}
        className="inline-flex h-10 items-center rounded-[2px] border border-[var(--line)] px-3 text-[13px] text-[var(--ink-soft)] transition-colors duration-[120ms] hover:border-[var(--line-strong)] hover:text-[var(--ink)]"
      >
        Open in Arena
      </Link>
    </div>
  );
}
