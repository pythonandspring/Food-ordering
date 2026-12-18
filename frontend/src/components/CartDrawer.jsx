import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";

import { useCart } from "../context/CartContext";
import { formatCurrency } from "../lib/format";
import ArrowGlyph from "./ArrowGlyph";
import EmptyState from "./EmptyState";
import FoodImage from "./FoodImage";

const CLOSE_DURATION_MS = 240;

export default function CartDrawer() {
  const { items, count, subtotal, drawerOpen, closeDrawer, setQuantity, removeItem } = useCart();
  const [rendered, setRendered] = useState(drawerOpen);
  const [closing, setClosing] = useState(false);
  const triggerRef = useRef(null);

  useEffect(() => {
    if (drawerOpen) {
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
  }, [drawerOpen, rendered]);

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") closeDrawer();
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [drawerOpen, closeDrawer]);

  if (!rendered) return null;

  return createPortal(
    <div
      className="drawer-overlay"
      data-closing={closing ? "true" : "false"}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closeDrawer();
      }}
      role="presentation"
    >
      <aside
        className="cart-drawer"
        data-closing={closing ? "true" : "false"}
        role="dialog"
        aria-modal="true"
        aria-label="Shopping cart"
      >
        <header className="drawer-header">
          <div>
            <span className="eyebrow">Order bag</span>
            <h2>Your cart</h2>
            <p className="mono small muted tabular">
              {count} {count === 1 ? "item" : "items"}
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={closeDrawer} aria-label="Close cart">
            <X size={19} />
          </button>
        </header>

        {items.length === 0 ? (
          <div className="drawer-empty">
            <EmptyState
              icon={ShoppingBag}
              title="Your cart is empty"
              message="Explore local menus and add freshly prepared dishes."
              action={
                <Link to="/browse" className="btn btn--primary" onClick={closeDrawer}>
                  Browse dishes <ArrowGlyph />
                </Link>
              }
            />
          </div>
        ) : (
          <>
            <div className="drawer-items">
              {items.map((item) => (
                <div className="drawer-item" key={item.id}>
                  <FoodImage src={item.image} alt={item.name} className="drawer-item-img" />
                  <div className="drawer-item-info">
                    <div className="drawer-item-name">{item.name}</div>
                    <div className="drawer-item-restaurant">{item.restaurant_name}</div>
                    <div className="drawer-item-price tabular">{formatCurrency(item.price)}</div>
                  </div>
                  <div className="drawer-item-actions">
                    <div className="qty-stepper qty-sm">
                      <button
                        type="button"
                        onClick={() => setQuantity(item.id, item.quantity - 1)}
                        aria-label={`Decrease quantity of ${item.name}`}
                      >
                        <Minus size={13} />
                      </button>
                      <span className="tabular">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => setQuantity(item.id, item.quantity + 1)}
                        aria-label={`Increase quantity of ${item.name}`}
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                    <button
                      type="button"
                      className="icon-btn icon-btn--sm icon-btn--danger"
                      onClick={() => removeItem(item.id)}
                      aria-label={`Remove ${item.name}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <footer className="drawer-footer">
              <div className="drawer-total">
                <span className="muted">Subtotal</span>
                <strong className="tabular">{formatCurrency(subtotal)}</strong>
              </div>
              <Link to="/cart" className="btn btn--primary btn--block" onClick={closeDrawer}>
                <ShoppingBag size={17} /> Go to checkout <ArrowGlyph />
              </Link>
            </footer>
          </>
        )}
      </aside>
    </div>,
    document.body,
  );
}
