import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { createPass } from "../lib/asciiEats";

const PondContext = createContext(null);

export const WATER_THEMES = [
  { id: "dinner", label: "Dinner", swatch: "#2d1b0e", themeColor: "#2d1b0e" },
  { id: "midnight", label: "Midnight", swatch: "#0a0a0a", themeColor: "#0a0a0a" },
  { id: "brunch", label: "Brunch", swatch: "#f5efe4", themeColor: "#f5efe4" },
];

const STORAGE_KEY = "infoodsys-service";

const INTERACTIVE_OR_SURFACE = [
  "a",
  "button",
  "input",
  "textarea",
  "select",
  "label",
  "[role='button']",
  "[role='tab']",
  "[role='menuitem']",
  ".nav",
  ".panel",
  ".food-card",
  ".restaurant-card",
  ".order-card",
  ".dash-order-card",
  ".delivery-card",
  ".delivery-completed-card",
  ".menu-manage-card",
  ".stat-card",
  ".summary-card",
  ".cart-items-card",
  ".info-card",
  ".modal",
  ".modal-backdrop",
  ".drawer-overlay",
  ".cart-drawer",
  ".hero__dispatch",
  ".hero__search",
  ".pond-dock",
  ".toast-stack",
  ".auth-card",
  ".footer",
].join(", ");

function getInitialTheme() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (WATER_THEMES.some((item) => item.id === saved)) return saved;
  } catch {
    // Ignore storage failures in restricted contexts.
  }
  return "brunch";
}

function syncThemeMeta(themeId) {
  const root = document.documentElement;
  root.dataset.theme = themeId;
  const entry = WATER_THEMES.find((item) => item.id === themeId) ?? WATER_THEMES[0];
  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "theme-color";
    document.head.appendChild(meta);
  }
  meta.content = entry.themeColor;
}

export function PondProvider({ children }) {
  const [theme, setThemeState] = useState(getInitialTheme);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false,
  );

  const pondCanvasRef = useRef(null);
  const snapCanvasRef = useRef(null);
  const pondInstanceRef = useRef(null);
  const dimElementsRef = useRef(new Set());

  useEffect(() => {
    syncThemeMeta(theme);
  }, [theme]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (event) => {
      setReducedMotion(event.matches);
      pondInstanceRef.current?.setReduce(event.matches);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const readPalette = useCallback(() => {
    const root = document.documentElement;
    const cs = getComputedStyle(root);
    const cssVar = (name, fallback) => cs.getPropertyValue(name).trim() || fallback;
    return {
      water: cssVar("--counter", "#2d1b0e"),
      ink: cssVar("--ink", "#f3e9d2"),
      accent: cssVar("--accent", "#e8784f"),
      dark: cssVar("color-scheme", "dark").includes("dark"),
    };
  }, []);

  const registerDim = useCallback((element) => {
    if (!element) return () => {};
    dimElementsRef.current.add(element);
    return () => {
      dimElementsRef.current.delete(element);
    };
  }, []);

  useEffect(() => {
    const canvas = pondCanvasRef.current;
    if (!canvas) return undefined;

    const pond = createPass({
      canvas,
      palette: readPalette,
      reduce: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      dpr: () => Math.min(2, window.devicePixelRatio || 1),
      dim: () => {
        const rects = [];
        dimElementsRef.current.forEach((el) => {
          if (!el.isConnected) return;
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight) {
            rects.push(r);
          }
        });
        return rects.length ? rects : null;
      },
    });

    pond.size(window.innerWidth, window.innerHeight);
    pond.start();
    pondInstanceRef.current = pond;

    let resizeTimer = 0;
    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        pond.size(window.innerWidth, window.innerHeight);
      }, 60);
    };

    const onFontReady = () => {
      pond.colors();
    };

    window.addEventListener("resize", onResize, { passive: true });
    document.fonts?.load(`600 12px "Geist Mono"`).then(onFontReady).catch(() => {});

    return () => {
      clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
      pond.stop();
      pondInstanceRef.current = null;
    };
  }, [readPalette]);

  useEffect(() => {
    let held = null;
    let fedAt = 0;

    const isBlockedTarget = (target) =>
      Boolean(target && target.closest && target.closest(INTERACTIVE_OR_SURFACE));

    const feedAtPoint = (x, y) => {
      const now = performance.now();
      if (now - fedAt < 450) return false;
      fedAt = now;
      return Boolean(pondInstanceRef.current?.feed(x, y));
    };

    const onPointerDown = (event) => {
      if (event.button !== 0 || isBlockedTarget(event.target)) return;
      if (event.pointerType === "touch" || event.pointerType === "pen") {
        clearTimeout(held?.timer);
        const { clientX, clientY } = event;
        held = {
          x: clientX,
          y: clientY,
          timer: setTimeout(() => {
            if (held) {
              feedAtPoint(held.x, held.y);
              held = null;
            }
          }, 420),
        };
        return;
      }
      pondInstanceRef.current?.paw(event.clientX, event.clientY);
    };

    const onPointerMove = (event) => {
      if (held && Math.hypot(event.clientX - held.x, event.clientY - held.y) > 14) {
        clearTimeout(held.timer);
        held = null;
      }
    };

    const onPointerUp = () => {
      if (held) {
        clearTimeout(held.timer);
        pondInstanceRef.current?.paw(held.x, held.y);
        held = null;
      }
    };

    const onPointerCancel = () => {
      if (held) {
        clearTimeout(held.timer);
        held = null;
      }
    };

    const onContextMenu = (event) => {
      if (isBlockedTarget(event.target)) return;
      event.preventDefault();
      if (held) {
        clearTimeout(held.timer);
        held = null;
      }
      feedAtPoint(event.clientX, event.clientY);
    };

    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
    window.addEventListener("contextmenu", onContextMenu);

    return () => {
      if (held) clearTimeout(held.timer);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
      window.removeEventListener("contextmenu", onContextMenu);
    };
  }, []);

  const setTheme = useCallback(
    (nextTheme, origin) => {
      if (!WATER_THEMES.some((item) => item.id === nextTheme) || nextTheme === theme) {
        return;
      }

      const pondCanvas = pondCanvasRef.current;
      const snap = snapCanvasRef.current;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      if (!reduce && pondCanvas && snap && pondCanvas.width && pondCanvas.height) {
        snap.width = pondCanvas.width;
        snap.height = pondCanvas.height;
        const sctx = snap.getContext("2d");
        sctx?.drawImage(pondCanvas, 0, 0);
        const x = origin?.x ?? window.innerWidth / 2;
        const y = origin?.y ?? window.innerHeight / 2;
        snap.style.setProperty("--x", `${x}px`);
        snap.style.setProperty("--y", `${y}px`);
        snap.classList.remove("wipe");
        snap.classList.add("show");
        void snap.offsetWidth;
        snap.classList.add("wipe");
      }

      syncThemeMeta(nextTheme);
      setThemeState(nextTheme);
      try {
        localStorage.setItem(STORAGE_KEY, nextTheme);
      } catch {
        // Ignore storage write failures.
      }
      pondInstanceRef.current?.colors();
    },
    [theme],
  );

  const togglePause = useCallback(() => {
    const pond = pondInstanceRef.current;
    if (!pond) return;
    const next = pond.pause();
    setPaused(next);
  }, []);

  const triggerPaw = useCallback((x, y) => {
    const pond = pondInstanceRef.current;
    if (!pond) return false;
    const px = x ?? window.innerWidth * 0.72;
    const py = y ?? window.innerHeight * 0.34;
    return pond.paw(px, py);
  }, []);

  const triggerFeed = useCallback((x, y) => {
    const pond = pondInstanceRef.current;
    if (!pond) return false;
    const fx = x ?? window.innerWidth * 0.68;
    const fy = y ?? window.innerHeight * 0.42;
    return pond.feed(fx, fy);
  }, []);

  const value = useMemo(
    () => ({
      theme,
      setTheme,
      paused,
      togglePause,
      reducedMotion,
      triggerPaw,
      triggerFeed,
      registerDim,
      pondCanvasRef,
      snapCanvasRef,
      pondInstanceRef,
    }),
    [
      theme,
      setTheme,
      paused,
      togglePause,
      reducedMotion,
      triggerPaw,
      triggerFeed,
      registerDim,
    ],
  );

  return <PondContext.Provider value={value}>{children}</PondContext.Provider>;
}

export function usePond() {
  const ctx = useContext(PondContext);
  if (!ctx) throw new Error("usePond must be used inside <PondProvider>");
  return ctx;
}
