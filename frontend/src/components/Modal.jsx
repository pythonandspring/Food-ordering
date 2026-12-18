import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

const CLOSE_DURATION_MS = 220;

export default function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  size = "md",
}) {
  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);
  const triggerRef = useRef(null);

  useEffect(() => {
    if (open) {
      if (!rendered) {
        triggerRef.current = document.activeElement;
      }
      setRendered(true);
      setClosing(false);
      return undefined;
    }
    if (!rendered) return undefined;

    setClosing(true);
    const timer = setTimeout(() => {
      setRendered(false);
      setClosing(false);
      const prev = triggerRef.current;
      triggerRef.current = null;
      if (prev && typeof prev.focus === "function" && prev.isConnected) {
        prev.focus();
      }
    }, CLOSE_DURATION_MS);
    return () => clearTimeout(timer);
  }, [open, rendered]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!rendered) return null;

  return createPortal(
    <div
      className="modal-backdrop"
      data-closing={closing ? "true" : "false"}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div
        className={`modal modal--${size}`}
        data-closing={closing ? "true" : "false"}
        role="dialog"
        aria-modal="true"
        aria-label={title || "Dialog"}
      >
        <div className="modal__header">
          <h2>{title}</h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>
        <div className="modal__body">{children}</div>
        {footer && <div className="modal__footer">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
