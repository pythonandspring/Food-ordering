import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  LogIn,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
} from "lucide-react";

import { apiPost } from "../api/client";
import ArrowGlyph from "../components/ArrowGlyph";
import EmptyState from "../components/EmptyState";
import FoodImage from "../components/FoodImage";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import { formatCurrency } from "../lib/format";

export default function Cart() {
  const { items, subtotal, setQuantity, removeItem, clearCart } = useCart();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [note, setNote] = useState("");
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState("");

  const deliveryFee = 0;
  const total = subtotal + deliveryFee;

  const placeOrder = async () => {
    setError("");
    if (!user) {
      navigate("/login", { state: { from: "/cart" } });
      return;
    }
    if (user.role !== "customer") {
      setError("Only customer accounts can place orders.");
      return;
    }
    if (items.length === 0) return;
    setPlacing(true);
    try {
      const payload = {
        items: items.map((item) => ({ food_id: item.id, quantity: item.quantity })),
        note,
      };
      const data = await apiPost("/customer/orders/", payload);
      clearCart();
      setNote("");
      toast.success("Order placed successfully!");
      const order = data.orders?.[0];
      navigate(order ? `/orders/${order.id}` : "/orders");
    } catch (err) {
      setError(err.message || "Could not place the order.");
      toast.error(err.message || "Could not place the order.");
    } finally {
      setPlacing(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="container page page--narrow">
        <EmptyState
          icon={ShoppingBag}
          title="Your cart is empty"
          message="Add dishes from local kitchens and they'll appear here for checkout."
          action={
            <Link to="/browse" className="btn btn--primary">
              Browse dishes <ArrowGlyph />
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="container page">
      <header className="page-head page-head__surface">
        <div>
          <span className="eyebrow">Checkout</span>
          <h1>Your cart</h1>
          <p className="muted">Review your items before placing the order.</p>
        </div>
      </header>

      <div className="cart-layout">
        <div className="panel cart-items-card">
          {items.map((item) => (
            <div className="cart-row" key={item.id}>
              <FoodImage src={item.image} alt={item.name} className="cart-row-img" />
              <div className="cart-row-info">
                <h3>{item.name}</h3>
                <p className="muted small">{item.restaurant_name}</p>
                <span className="cart-row-price tabular">{formatCurrency(item.price)}</span>
              </div>
              <div className="cart-row-controls">
                <div className="qty-stepper">
                  <button
                    type="button"
                    onClick={() => setQuantity(item.id, item.quantity - 1)}
                    aria-label={`Decrease ${item.name}`}
                  >
                    <Minus size={14} />
                  </button>
                  <span className="tabular">{item.quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity(item.id, item.quantity + 1)}
                    aria-label={`Increase ${item.name}`}
                  >
                    <Plus size={14} />
                  </button>
                </div>
                <strong className="cart-row-total tabular">
                  {formatCurrency(item.quantity * Number(item.price))}
                </strong>
                <button
                  type="button"
                  className="icon-btn icon-btn--danger"
                  onClick={() => removeItem(item.id)}
                  aria-label={`Remove ${item.name}`}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>

        <aside className="panel summary-card">
          <header className="panel__header" style={{ marginBottom: 4 }}>
            <h2>Order summary</h2>
          </header>
          <div className="summary-row">
            <span className="muted">Subtotal</span>
            <span className="tabular">{formatCurrency(subtotal)}</span>
          </div>
          <div className="summary-row">
            <span className="muted">Delivery fee</span>
            <span className="free-tag">FREE</span>
          </div>
          <div className="summary-divider" />
          <div className="summary-row summary-total">
            <span>Total</span>
            <strong className="tabular">{formatCurrency(total)}</strong>
          </div>

          <div className="field">
            <label htmlFor="delivery-note">Delivery note (optional)</label>
            <textarea
              id="delivery-note"
              rows={3}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Extra spicy, ring the bell twice..."
            />
          </div>

          {error ? (
            <div className="form-error" role="alert">
              <AlertCircle size={16} aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : null}

          {!user ? (
            <div className="notice">
              <LogIn size={16} aria-hidden="true" />
              <span>Sign in as a customer to place your order.</span>
            </div>
          ) : null}

          <button
            type="button"
            className="btn btn--primary btn--block"
            onClick={placeOrder}
            disabled={placing || (user && user.role !== "customer")}
          >
            <ShoppingBag size={17} />
            {placing ? "Placing order…" : user ? "Place order" : "Sign in to order"}
          </button>

          <Link to="/browse" className="btn btn--outline btn--sm btn--block">
            Add more items
          </Link>
        </aside>
      </div>
    </div>
  );
}
