import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";

const ToastContext = createContext(null);

const ICONS = {
  success: CheckCircle2,
  error: AlertTriangle,
  info: Info,
};

const EXIT_MS = 280;
const SWIPE_DISMISS_PX = 36;
const SWIPE_VELOCITY = 0.11;

function ToastItem({ toast, onDismiss, onHoldChange }) {
  const [mounted, setMounted] = useState(false);
  const elRef = useRef(null);
  const dragRef = useRef({ active: false, pointerId: null, startY: 0, startT: 0, dy: 0 });

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const handlePointerDown = (event) => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    if (event.target.closest("button")) return;
    const node = elRef.current;
    if (!node) return;
    dragRef.current = {
      active: true,
      pointerId: event.pointerId,
      startY: event.clientY,
      startT: performance.now(),
      dy: 0,
    };
    node.setPointerCapture(event.pointerId);
    node.style.transition = "none";
    onHoldChange(toast.id, true);
  };

  const handlePointerMove = (event) => {
    const drag = dragRef.current;
    const node = elRef.current;
    if (!drag.active || !node) return;
    const rawDy = event.clientY - drag.startY;
    // Allow downward dismiss, damp upward pull subtly so touch feels elastic.
    const dy = rawDy < 0 ? rawDy * 0.25 : rawDy;
    drag.dy = rawDy;
    node.style.transform = `translateY(${dy.toFixed(1)}px)`;
    node.style.opacity = String(Math.max(0.25, 1 - Math.max(0, rawDy) / 140));
  };

  const endDrag = (event, cancelled) => {
    const drag = dragRef.current;
    const node = elRef.current;
    if (!drag.active || !node) return;
    drag.active = false;
    try {
      if (node.hasPointerCapture(event.pointerId)) {
        node.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore already released pointer capture.
    }
    node.style.transition = "";

    const elapsed = Math.max(1, performance.now() - drag.startT);
    const velocity = drag.dy / elapsed;
    const shouldDismiss =
      !cancelled && (drag.dy >= SWIPE_DISMISS_PX || velocity > SWIPE_VELOCITY);

    if (shouldDismiss) {
      onDismiss(toast.id);
      return;
    }

    node.style.transform = "";
    node.style.opacity = "";
    onHoldChange(toast.id, false);
  };

  const Icon = ICONS[toast.type] ?? Info;

  return (
    <div
      ref={elRef}
      className={`toast toast--${toast.type}`}
      data-mounted={mounted ? "true" : "false"}
      data-exiting={toast.exiting ? "true" : "false"}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => endDrag(e, false)}
      onPointerCancel={(e) => endDrag(e, true)}
    >
      <Icon size={18} aria-hidden="true" />
      <span>{toast.message}</span>
      <button
        type="button"
        className="toast__close"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
      >
        <X size={15} />
      </button>
    </div>
  );
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());
  const durations = useRef(new Map());

  const clearTimers = useCallback((id) => {
    const entry = timers.current.get(id);
    if (!entry) return;
    if (entry.hide) clearTimeout(entry.hide);
    if (entry.remove) clearTimeout(entry.remove);
    timers.current.delete(id);
  }, []);

  const dismiss = useCallback(
    (id) => {
      clearTimers(id);
      setToasts((current) =>
        current.map((item) =>
          item.id === id ? { ...item, exiting: true } : item,
        ),
      );
      const removeTimer = setTimeout(() => {
        setToasts((current) => current.filter((item) => item.id !== id));
        durations.current.delete(id);
        timers.current.delete(id);
      }, EXIT_MS);
      timers.current.set(id, { remove: removeTimer });
    },
    [clearTimers],
  );

  const scheduleAutoDismiss = useCallback(
    (id, ms) => {
      clearTimers(id);
      const hideTimer = setTimeout(() => dismiss(id), ms);
      timers.current.set(id, { hide: hideTimer });
    },
    [clearTimers, dismiss],
  );

  const handleHoldChange = useCallback(
    (id, holding) => {
      if (holding) {
        clearTimers(id);
      } else {
        const ms = durations.current.get(id) ?? 2200;
        scheduleAutoDismiss(id, Math.min(ms, 2600));
      }
    },
    [clearTimers, scheduleAutoDismiss],
  );

  const notify = useCallback(
    (message, type = "info", duration = 4200) => {
      const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
      durations.current.set(id, duration);
      setToasts((current) => [
        ...current.slice(-3),
        { id, message, type, exiting: false },
      ]);
      scheduleAutoDismiss(id, duration);
      return id;
    },
    [scheduleAutoDismiss],
  );

  useEffect(() => {
    return () => {
      timers.current.forEach((entry) => {
        if (entry.hide) clearTimeout(entry.hide);
        if (entry.remove) clearTimeout(entry.remove);
      });
      timers.current.clear();
    };
  }, []);

  const toast = useMemo(
    () => ({
      notify,
      success: (message) => notify(message, "success"),
      error: (message) => notify(message, "error"),
      info: (message) => notify(message, "info"),
    }),
    [notify],
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((item) => (
          <ToastItem
            key={item.id}
            toast={item}
            onDismiss={dismiss}
            onHoldChange={handleHoldChange}
          />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside <ToastProvider>");
  return context;
}
