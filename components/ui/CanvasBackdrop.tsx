'use client';

import React, { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { useApp } from '@/components/providers/AppProvider';

/**
 * Persistent drafting grid backdrop.
 * - 8px minor / 96px major module + outer corner registration marks
 * - 4% alpha ceiling (--grid-ink)
 * - DPR capped at 1.5
 * - Single rAF coalesced on scroll/resize only, paused on visibilitychange
 * - Under reduced motion: draws exactly one static frame
 * - Torn down and rebuilt on route change
 */
export function CanvasBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pathname = usePathname();
  const { resolvedReducedMotion } = useApp();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId: number | null = null;
    let disposed = false;

    const drawFrame = () => {
      rafId = null;
      if (disposed || document.hidden) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = window.innerWidth;
      const h = window.innerHeight;
      const targetW = Math.floor(w * dpr);
      const targetH = Math.floor(h * dpr);

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const scrollY = resolvedReducedMotion ? 0 : window.scrollY;
      const minor = 8;
      const major = 96;

      // Minor 8px rules (very faint 1.5% alpha so major 96px stays <= 4% ceiling)
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(243, 245, 246, 0.015)';
      ctx.beginPath();
      const minorOffsetY = -(scrollY % minor);
      for (let x = 0.5; x < w; x += minor) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let y = minorOffsetY + 0.5; y < h; y += minor) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();

      // Major 96px module (4% alpha ceiling)
      ctx.strokeStyle = 'rgba(243, 245, 246, 0.04)';
      ctx.beginPath();
      const majorOffsetY = -(scrollY % major);
      for (let x = 0.5; x < w; x += major) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let y = majorOffsetY + 0.5; y < h; y += major) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();

      // Outer margin registration marks (4% alpha ceiling)
      ctx.strokeStyle = 'rgba(243, 245, 246, 0.04)';
      const m = 16;
      const arm = 12;
      ctx.beginPath();
      // Top-left
      ctx.moveTo(m, m + arm);
      ctx.lineTo(m, m);
      ctx.lineTo(m + arm, m);
      // Top-right
      ctx.moveTo(w - m - arm, m);
      ctx.lineTo(w - m, m);
      ctx.lineTo(w - m, m + arm);
      // Bottom-left
      ctx.moveTo(m, h - m - arm);
      ctx.lineTo(m, h - m);
      ctx.lineTo(m + arm, h - m);
      // Bottom-right
      ctx.moveTo(w - m - arm, h - m);
      ctx.lineTo(w - m, h - m);
      ctx.lineTo(w - m, h - m - arm);
      ctx.stroke();
    };

    const scheduleDraw = () => {
      if (disposed || document.hidden || rafId !== null) return;
      rafId = window.requestAnimationFrame(drawFrame);
    };

    // Draw initial frame
    drawFrame();

    if (resolvedReducedMotion) {
      const onResizeStatic = () => scheduleDraw();
      window.addEventListener('resize', onResizeStatic, { passive: true });
      return () => {
        disposed = true;
        window.removeEventListener('resize', onResizeStatic);
        if (rafId !== null) window.cancelAnimationFrame(rafId);
      };
    }

    const onVisibility = () => {
      if (!document.hidden) scheduleDraw();
    };

    window.addEventListener('scroll', scheduleDraw, { passive: true });
    window.addEventListener('resize', scheduleDraw, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      disposed = true;
      window.removeEventListener('scroll', scheduleDraw);
      window.removeEventListener('resize', scheduleDraw);
      document.removeEventListener('visibilitychange', onVisibility);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [pathname, resolvedReducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 z-0 h-full w-full pointer-events-none"
      aria-hidden="true"
    />
  );
}
