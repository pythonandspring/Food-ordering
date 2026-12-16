import { useEffect, useLayoutEffect, useRef } from "react";

/**
 * Slides a GPU-composited tab indicator pill or underline under the active tab.
 * Measures via layout box once (and on resize/font load with `.is-jump`), then
 * animates strictly via CSS transform variables (`--x`, `--y`, `--sx`, `--sy`).
 */
export default function useTabIndicator(
  containerRef,
  activeKey,
  { variant = "pill" } = {},
) {
  const indicatorRef = useRef(null);
  const baseRef = useRef(null);
  const rafRef = useRef(0);

  const position = (jump = false) => {
    const container = containerRef.current;
    const indicator = indicatorRef.current;
    if (!container || !indicator) return;

    const activeTab = container.querySelector('[role="tab"][aria-selected="true"]');
    if (!activeTab) {
      indicator.style.opacity = "0";
      return;
    }

    const w = activeTab.offsetWidth;
    const h = variant === "underline" ? 2 : activeTab.offsetHeight;
    if (w <= 0) return;

    const x = activeTab.offsetLeft;
    const y = variant === "underline" ? 0 : activeTab.offsetTop;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (jump || reduce || !baseRef.current) {
      baseRef.current = { w: Math.max(1, w), h: Math.max(1, h) };
      indicator.classList.add("is-jump");
      indicator.style.setProperty("--w", `${baseRef.current.w}px`);
      indicator.style.setProperty("--h", `${baseRef.current.h}px`);
      indicator.style.setProperty("--x", `${x}px`);
      indicator.style.setProperty("--y", `${y}px`);
      indicator.style.setProperty("--sx", "1");
      indicator.style.setProperty("--sy", "1");
      indicator.style.opacity = "1";
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        indicator.classList.remove("is-jump");
      });
      return;
    }

    indicator.classList.remove("is-jump");
    indicator.style.setProperty("--x", `${x}px`);
    indicator.style.setProperty("--y", `${y}px`);
    indicator.style.setProperty("--sx", (w / baseRef.current.w).toFixed(4));
    indicator.style.setProperty(
      "--sy",
      variant === "underline" ? "1" : (h / baseRef.current.h).toFixed(4),
    );
    indicator.style.opacity = "1";
  };

  useLayoutEffect(() => {
    position(baseRef.current === null);
    return () => cancelAnimationFrame(rafRef.current);
  }, [activeKey, variant]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    let cancelled = false;
    const snap = () => {
      if (!cancelled) position(true);
    };

    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(snap) : null;
    observer?.observe(container);
    document.fonts?.ready?.then(snap).catch(() => {});

    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  }, [containerRef, variant]);

  return indicatorRef;
}
