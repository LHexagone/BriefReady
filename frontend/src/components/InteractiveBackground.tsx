import { useEffect, useRef } from 'react';

interface Ripple {
  x: number;
  y: number;
  start: number;
}

const GRID_SPACING = 22;
const BASE_RADIUS = 0.9;
const MAX_RADIUS = 1.45;
const INFLUENCE_RADIUS = 120;
const MAGNETIC_PUSH = 1.2;
const SPOTLIGHT_RADIUS = 200;
const RIPPLE_DURATION = 700;
const RIPPLE_MAX_RADIUS = 180;
const RIPPLE_BAND = 28;

export function InteractiveBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId: number | null = null;

    let pointerActive = false;
    let targetX = -9999;
    let targetY = -9999;
    let smoothX = -9999;
    let smoothY = -9999;
    const ripples: Ripple[] = [];

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawFrame(performance.now());
    };

    const drawFrame = (now: number) => {
      ctx.clearRect(0, 0, width, height);

      // Clean expired ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        if (now - ripples[i].start > RIPPLE_DURATION) {
          ripples.splice(i, 1);
        }
      }

      // Soft cursor spotlight
      if (pointerActive && !prefersReduced) {
        const grad = ctx.createRadialGradient(
          smoothX,
          smoothY,
          0,
          smoothX,
          smoothY,
          SPOTLIGHT_RADIUS,
        );
        grad.addColorStop(0, 'rgba(108, 164, 248, 0.032)');
        grad.addColorStop(0.55, 'rgba(181, 139, 247, 0.012)');
        grad.addColorStop(1, 'rgba(108, 164, 248, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      }

      const startX = (width % GRID_SPACING) / 2;
      const startY = (height % GRID_SPACING) / 2;

      for (let y = startY; y <= height; y += GRID_SPACING) {
        for (let x = startX; x <= width; x += GRID_SPACING) {
          let intensity = 0;
          let drawX = x;
          let drawY = y;
          let purpleMix = 0;

          if (pointerActive && !prefersReduced) {
            const dx = x - smoothX;
            const dy = y - smoothY;
            const distSq = dx * dx + dy * dy;
            if (distSq < INFLUENCE_RADIUS * INFLUENCE_RADIUS) {
              const dist = Math.sqrt(distSq);
              const t = 1 - dist / INFLUENCE_RADIUS;
              const eased = t * t * (3 - 2 * t);
              intensity = Math.max(intensity, eased);
              purpleMix = (1 - t) * 0.45;
              if (dist > 0.01) {
                const push = eased * MAGNETIC_PUSH;
                drawX += (dx / dist) * push;
                drawY += (dy / dist) * push;
              }
            }
          }

          if (!prefersReduced && ripples.length > 0) {
            for (const r of ripples) {
              const progress = (now - r.start) / RIPPLE_DURATION;
              const currentRadius = progress * RIPPLE_MAX_RADIUS;
              const dx = x - r.x;
              const dy = y - r.y;
              const dist = Math.sqrt(dx * dx + dy * dy);
              const delta = Math.abs(dist - currentRadius);
              if (delta < RIPPLE_BAND) {
                const wave = (1 - delta / RIPPLE_BAND) * (1 - progress) * 0.5;
                if (wave > intensity) {
                  intensity = wave;
                  purpleMix = progress * 0.35;
                }
              }
            }
          }

          if (intensity > 0.01) {
            const radius = BASE_RADIUS + (MAX_RADIUS - BASE_RADIUS) * intensity;
            const colorBlend = intensity * 0.55;
            // Blend base #202430 (32,36,48) toward #6ca4f8 (108,164,248) with faint #b58bf7 (181,139,247)
            const targetR = 108 + (181 - 108) * purpleMix;
            const targetG = 164 + (139 - 164) * purpleMix;
            const targetB = 248 + (247 - 248) * purpleMix;
            const cr = Math.round(32 + (targetR - 32) * colorBlend);
            const cg = Math.round(36 + (targetG - 36) * colorBlend);
            const cb = Math.round(48 + (targetB - 48) * colorBlend);
            ctx.fillStyle = `rgb(${cr}, ${cg}, ${cb})`;
            ctx.beginPath();
            ctx.arc(drawX, drawY, radius, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = '#202430';
            ctx.beginPath();
            ctx.arc(x, y, BASE_RADIUS, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    };

    const tick = (now: number) => {
      if (pointerActive) {
        smoothX += (targetX - smoothX) * 0.14;
        smoothY += (targetY - smoothY) * 0.14;
      }

      drawFrame(now);

      const pointerMoving =
        pointerActive &&
        (Math.abs(targetX - smoothX) > 0.35 || Math.abs(targetY - smoothY) > 0.35);
      const hasRipples = ripples.length > 0;

      if (pointerMoving || hasRipples) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };

    const schedule = () => {
      if (prefersReduced || rafId !== null) return;
      rafId = window.requestAnimationFrame(tick);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (prefersReduced) return;
      if (!pointerActive) {
        smoothX = e.clientX;
        smoothY = e.clientY;
        pointerActive = true;
      }
      targetX = e.clientX;
      targetY = e.clientY;
      schedule();
    };

    const onPointerLeave = () => {
      pointerActive = false;
      drawFrame(performance.now());
    };

    const onPointerDown = (e: PointerEvent) => {
      if (prefersReduced) return;
      ripples.push({ x: e.clientX, y: e.clientY, start: performance.now() });
      schedule();
    };

    resize();
    window.addEventListener('resize', resize);
    if (!prefersReduced) {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerdown', onPointerDown, { passive: true });
      document.addEventListener('pointerleave', onPointerLeave);
    }

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
}
