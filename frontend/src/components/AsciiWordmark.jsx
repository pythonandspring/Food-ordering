import { useEffect, useRef } from "react";

import { usePond } from "../context/PondContext";
import { AsciiMark } from "../lib/asciiEats";

export default function AsciiWordmark({ text = "InFOODsys" }) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const markRef = useRef(null);

  const { theme, paused, reducedMotion, pondInstanceRef } = usePond();

  const stateRef = useRef({ paused, reducedMotion });
  stateRef.current = { paused, reducedMotion };

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return undefined;

    let cancelled = false;
    let ready = false;
    let rafId = 0;
    let resizeTimer = 0;
    let lastDraw = 0;
    let lastWidth = wrap.clientWidth || window.innerWidth - 48;

    const getSpec = () => {
      const avail = wrap.clientWidth || window.innerWidth - 48;
      const maxW = Math.max(240, Math.min(540, avail));
      const compact = avail < 430;
      const fontPx = compact ? 54 : avail < 640 ? 66 : 78;
      return {
        text,
        font: `700 ${fontPx}px "Noto Serif Display", Georgia, serif`,
        cw: compact ? 3 : 4,
        ch: compact ? 5 : 6,
        maxW,
        edge: true,
        glow: 0.72,
        tone: 1,
      };
    };

    const mark = AsciiMark(canvas, getSpec, {
      tint: (x, y) => pondInstanceRef.current?.tint(x, y) ?? null,
      light: (x, y) => pondInstanceRef.current?.light(x, y) ?? 0,
    });
    markRef.current = mark;

    const rebuild = () => {
      ready = false;
      const nowSec = performance.now() / 1000;
      mark.build(nowSec).then(() => {
        if (cancelled) return;
        ready = true;
        mark.draw(performance.now() / 1000, stateRef.current.reducedMotion);
      });
    };

    rebuild();

    const frame = (ts) => {
      rafId = requestAnimationFrame(frame);
      if (!ready || document.hidden) return;
      if (stateRef.current.paused || stateRef.current.reducedMotion) return;
      if (ts - lastDraw < 66) return;
      lastDraw = ts;
      mark.draw(ts / 1000, false);
    };
    rafId = requestAnimationFrame(frame);

    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            const w = wrap.clientWidth;
            if (!w || Math.abs(w - lastWidth) < 28) return;
            lastWidth = w;
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
              if (!cancelled) rebuild();
            }, 120);
          })
        : null;
    observer?.observe(wrap);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      clearTimeout(resizeTimer);
      observer?.disconnect();
      mark.destroy();
      markRef.current = null;
    };
  }, [text, pondInstanceRef]);

  useEffect(() => {
    markRef.current?.draw(performance.now() / 1000, reducedMotion);
  }, [theme, paused, reducedMotion]);

  return (
    <div ref={wrapRef} className="ascii-wordmark" role="img" aria-label={text}>
      <canvas ref={canvasRef} className="wordmark" aria-hidden="true" />
    </div>
  );
}
