import { useEffect, useRef } from 'react';

interface Ripple {
  x: number;
  y: number;
  start: number;
}

const GRID_SPACING = 22;
const BASE_RADIUS = 0.9;
const MAX_RADIUS = 1.45;
const INFLUENCE_RADIUS = 165;
const MAGNETIC_PUSH = 1.2;
const SPOTLIGHT_RADIUS = 280;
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

    const mq =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    let prefersReduced = mq?.matches ?? false;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId: number | null = null;
    const baseCanvas = document.createElement('canvas');
    const baseCtx = baseCanvas.getContext('2d');
    let baseDotRgb: [number, number, number] = [32, 36, 48];

    const parseCssColorToRgb = (color: string): [number, number, number] => {
      const trimmed = color.trim();
      if (trimmed.startsWith('#')) {
        const hex = trimmed.slice(1);
        if (hex.length === 3) {
          return [
            parseInt(hex[0] + hex[0], 16),
            parseInt(hex[1] + hex[1], 16),
            parseInt(hex[2] + hex[2], 16),
          ];
        }
        if (hex.length >= 6) {
          return [
            parseInt(hex.slice(0, 2), 16),
            parseInt(hex.slice(2, 4), 16),
            parseInt(hex.slice(4, 6), 16),
          ];
        }
      }
      const rgbMatch = trimmed.match(/rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
      if (rgbMatch) {
        return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
      }
      return [32, 36, 48];
    };

    let pointerActive = false;
    let pointerAlpha = 0;
    let targetX = -9999;
    let targetY = -9999;
    let smoothX = -9999;
    let smoothY = -9999;
    const ripples: Ripple[] = [];

    const drawStaticGrid = () => {
      if (!baseCtx) return;
      baseCanvas.width = Math.round(width * dpr);
      baseCanvas.height = Math.round(height * dpr);
      baseCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      baseCtx.clearRect(0, 0, width, height);
      const dotColor =
        getComputedStyle(document.documentElement).getPropertyValue('--bg-dot').trim() || '#202430';
      baseDotRgb = parseCssColorToRgb(dotColor);
      baseCtx.fillStyle = dotColor;

      const startX = (width % GRID_SPACING) / 2;
      const startY = (height % GRID_SPACING) / 2;
      for (let y = startY; y <= height; y += GRID_SPACING) {
        for (let x = startX; x <= width; x += GRID_SPACING) {
          baseCtx.beginPath();
          baseCtx.arc(x, y, BASE_RADIUS, 0, Math.PI * 2);
          baseCtx.fill();
        }
      }
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawStaticGrid();
      drawFrame(performance.now());
    };

    const drawFrame = (now: number) => {
      ctx.clearRect(0, 0, width, height);
      if (baseCanvas.width > 0 && baseCanvas.height > 0) {
        ctx.drawImage(baseCanvas, 0, 0, width, height);
      }

      // Clean expired ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        if (now - ripples[i].start > RIPPLE_DURATION) {
          ripples.splice(i, 1);
        }
      }

      if (prefersReduced || (pointerAlpha <= 0.005 && ripples.length === 0)) {
        return;
      }

      const startX = (width % GRID_SPACING) / 2;
      const startY = (height % GRID_SPACING) / 2;

      const drawRegion = (minX: number, minY: number, maxX: number, maxY: number) => {
        const colStart = Math.max(0, Math.floor((minX - startX) / GRID_SPACING));
        const colEnd = Math.ceil((Math.min(width, maxX) - startX) / GRID_SPACING);
        const rowStart = Math.max(0, Math.floor((minY - startY) / GRID_SPACING));
        const rowEnd = Math.ceil((Math.min(height, maxY) - startY) / GRID_SPACING);

        for (let r = rowStart; r <= rowEnd; r++) {
          const y = startY + r * GRID_SPACING;
          if (y < 0 || y > height) continue;
          for (let c = colStart; c <= colEnd; c++) {
            const x = startX + c * GRID_SPACING;
            if (x < 0 || x > width) continue;

            let intensity = 0;
            let drawX = x;
            let drawY = y;
            let purpleMix = 0;

            if (pointerAlpha > 0.005) {
              const dx = x - smoothX;
              const dy = y - smoothY;
              const distSq = dx * dx + dy * dy;
              if (distSq < INFLUENCE_RADIUS * INFLUENCE_RADIUS) {
                const dist = Math.sqrt(distSq);
                const t = 1 - dist / INFLUENCE_RADIUS;
                const eased = t * t * (3 - 2 * t) * t * pointerAlpha;
                intensity = Math.max(intensity, eased);
                purpleMix = (1 - t) * 0.45;
                if (dist > 0.01) {
                  const push = eased * MAGNETIC_PUSH;
                  drawX += (dx / dist) * push;
                  drawY += (dy / dist) * push;
                }
              }
            }

            if (ripples.length > 0) {
              for (const rp of ripples) {
                const progress = (now - rp.start) / RIPPLE_DURATION;
                const currentRadius = progress * RIPPLE_MAX_RADIUS;
                const dx = x - rp.x;
                const dy = y - rp.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                const delta = Math.abs(dist - currentRadius);
                if (delta < RIPPLE_BAND) {
                  const u = 1 - delta / RIPPLE_BAND;
                  const bandEase = u * u * (3 - 2 * u);
                  const wave = bandEase * (1 - progress) * 0.5;
                  if (wave > intensity) {
                    intensity = wave;
                    purpleMix = progress * 0.35;
                  }
                }
              }
            }

            if (intensity > 0.01) {
              // Erase the static dot before drawing displaced/tinted dot
              ctx.clearRect(x - BASE_RADIUS - 1, y - BASE_RADIUS - 1, (BASE_RADIUS + 1) * 2, (BASE_RADIUS + 1) * 2);
              const radius = BASE_RADIUS + (MAX_RADIUS - BASE_RADIUS) * intensity;
              const colorBlend = intensity * 0.4;
              const targetR = 122 + (153 - 122) * purpleMix;
              const targetG = 151 + (136 - 151) * purpleMix;
              const targetB = 191 + (184 - 191) * purpleMix;
              const cr = Math.round(baseDotRgb[0] + (targetR - baseDotRgb[0]) * colorBlend);
              const cg = Math.round(baseDotRgb[1] + (targetG - baseDotRgb[1]) * colorBlend);
              const cb = Math.round(baseDotRgb[2] + (targetB - baseDotRgb[2]) * colorBlend);
              ctx.fillStyle = `rgb(${cr}, ${cg}, ${cb})`;
              ctx.beginPath();
              ctx.arc(drawX, drawY, radius, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      };

      if (pointerAlpha > 0.005) {
        drawRegion(
          smoothX - INFLUENCE_RADIUS,
          smoothY - INFLUENCE_RADIUS,
          smoothX + INFLUENCE_RADIUS,
          smoothY + INFLUENCE_RADIUS,
        );
      }

      for (const rp of ripples) {
        const currentRadius = ((now - rp.start) / RIPPLE_DURATION) * RIPPLE_MAX_RADIUS;
        const reach = currentRadius + RIPPLE_BAND;
        drawRegion(rp.x - reach, rp.y - reach, rp.x + reach, rp.y + reach);
      }

      // Soft cursor spotlight composited underneath dots so clearRect never cuts holes in the glow
      if (pointerAlpha > 0.005) {
        ctx.save();
        ctx.globalCompositeOperation = 'destination-over';
        const grad = ctx.createRadialGradient(
          smoothX,
          smoothY,
          0,
          smoothX,
          smoothY,
          SPOTLIGHT_RADIUS,
        );
        grad.addColorStop(0, `rgba(122, 151, 191, ${(0.036 * pointerAlpha).toFixed(4)})`);
        grad.addColorStop(0.22, `rgba(122, 151, 191, ${(0.026 * pointerAlpha).toFixed(4)})`);
        grad.addColorStop(0.45, `rgba(136, 144, 188, ${(0.014 * pointerAlpha).toFixed(4)})`);
        grad.addColorStop(0.68, `rgba(153, 136, 184, ${(0.006 * pointerAlpha).toFixed(4)})`);
        grad.addColorStop(0.86, `rgba(122, 151, 191, ${(0.0018 * pointerAlpha).toFixed(4)})`);
        grad.addColorStop(1, 'rgba(122, 151, 191, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(
          smoothX - SPOTLIGHT_RADIUS,
          smoothY - SPOTLIGHT_RADIUS,
          SPOTLIGHT_RADIUS * 2,
          SPOTLIGHT_RADIUS * 2,
        );
        ctx.restore();
      }
    };

    const tick = (now: number) => {
      if (pointerActive) {
        smoothX += (targetX - smoothX) * 0.14;
        smoothY += (targetY - smoothY) * 0.14;
        pointerAlpha += (1 - pointerAlpha) * 0.16;
      } else {
        pointerAlpha += (0 - pointerAlpha) * 0.1;
        if (pointerAlpha < 0.005) pointerAlpha = 0;
      }

      drawFrame(now);

      const pointerMoving =
        pointerActive &&
        (Math.abs(targetX - smoothX) > 0.35 ||
          Math.abs(targetY - smoothY) > 0.35 ||
          Math.abs(1 - pointerAlpha) > 0.005);
      const pointerFading = !pointerActive && pointerAlpha > 0.005;
      const hasRipples = ripples.length > 0;

      if (pointerMoving || pointerFading || hasRipples) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };

    const schedule = () => {
      if (prefersReduced || document.hidden || rafId !== null) return;
      rafId = window.requestAnimationFrame(tick);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (prefersReduced || document.hidden) return;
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
      schedule();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (prefersReduced || document.hidden) return;
      ripples.push({ x: e.clientX, y: e.clientY, start: performance.now() });
      schedule();
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        pointerActive = false;
        pointerAlpha = 0;
        ripples.length = 0;
        drawFrame(performance.now());
      }
    };

    const bindPointerListeners = () => {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerdown', onPointerDown, { passive: true });
      document.addEventListener('pointerleave', onPointerLeave);
    };

    const unbindPointerListeners = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('pointerleave', onPointerLeave);
    };

    const onMotionChange = (e: MediaQueryListEvent) => {
      prefersReduced = e.matches;
      if (prefersReduced) {
        unbindPointerListeners();
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        pointerActive = false;
        pointerAlpha = 0;
        ripples.length = 0;
        drawFrame(performance.now());
      } else {
        bindPointerListeners();
      }
    };

    resize();
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibilityChange);
    mq?.addEventListener?.('change', onMotionChange);
    const themeObserver = new MutationObserver(() => {
      drawStaticGrid();
      drawFrame(performance.now());
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    if (!prefersReduced) {
      bindPointerListeners();
    }

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      themeObserver.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      mq?.removeEventListener?.('change', onMotionChange);
      unbindPointerListeners();
      baseCanvas.width = 0;
      baseCanvas.height = 0;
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
