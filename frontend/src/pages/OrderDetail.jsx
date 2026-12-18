import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Bike,
  Check,
  ChefHat,
  Clock,
  Home,
  MapPin,
  Phone,
  Receipt,
  Store,
  XCircle,
} from "lucide-react";

import { apiGet, apiPost } from "../api/client";
import { ErrorState, PageLoader } from "../components/Loaders";
import Modal from "../components/Modal";
import StatusBadge from "../components/StatusBadge";
import { useToast } from "../context/ToastContext";
import { formatCurrency, formatDate } from "../lib/format";

const STEP_ICONS = [Receipt, ChefHat, Bike, Check];

function parseItems(text = "") {
  const items = [];
  const regex = /([^,()]+?)\s*\(x(\d+)\)/g;
  let match;
  while ((match = regex.exec(text)) !== null) {
    items.push({ name: match[1].trim(), quantity: Number(match[2]) });
  }
  return items.length > 0 ? items : null;
}

export default function OrderDetail() {
  const { id } = useParams();
  const toast = useToast();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(
    (silent = false) => {
      if (!silent) setLoading(true);
      apiGet(`/customer/orders/${id}/`)
        .then((data) => {
          setOrder(data);
          setError("");
        })
        .catch((err) => {
          if (!silent) setError(err.message || "Order not found.");
        })
        .finally(() => {
          if (!silent) setLoading(false);
        });
    },
    [id],
  );

  useEffect(() => {
    load();
    const timer = window.setInterval(() => load(true), 20000);
    return () => window.clearInterval(timer);
  }, [load]);

  const parsedItems = useMemo(() => parseItems(order?.item), [order?.item]);

  const cancelOrder = async () => {
    setCancelling(true);
    try {
      const data = await apiPost(`/customer/orders/${id}/cancel/`);
      setOrder(data.order);
      toast.success("Order cancelled.");
      setConfirmOpen(false);
    } catch (err) {
      toast.error(err.message || "Could not cancel the order.");
    } finally {
      setCancelling(false);
    }
  };

  if (loading) return <PageLoader label="Loading order details…" />;

  if (error || !order) {
    return (
      <div className="container page page--narrow">
        <ErrorState title="Order not found" message={error} />
        <div className="center">
          <Link to="/orders" className="btn btn--outline">
            Back to orders
          </Link>
        </div>
      </div>
    );
  }

  const cancelled = order.status === "CANCELLED";

  return (
    <div className="container page">
      <Link to="/orders" className="back-link">
        <ArrowLeft size={15} /> Back to orders
      </Link>

      <header className="page-head page-head__surface">
        <div>
          <span className="eyebrow">Order #{order.order_no}</span>
          <h1>{order.restaurant_name}</h1>
          <p className="muted small row">
            <Clock size={14} aria-hidden="true" /> Placed on {formatDate(order.date_time)}
          </p>
        </div>
        <div className="row">
          <StatusBadge status={order.status} />
          <div className="tracking-price tabular">{formatCurrency(order.sum_of_price)}</div>
        </div>
      </header>

      {cancelled ? (
        <div className="form-error" style={{ marginBottom: 20 }}>
          <XCircle size={18} aria-hidden="true" />
          <span>This order was cancelled.</span>
        </div>
      ) : (
        <>
          <section className="panel tracking-stepper">
            {(order.status_steps || []).map((step, index) => {
              const Icon = STEP_ICONS[index] || Check;
              const done = index <= order.current_step;
              const current = index === order.current_step;
              return (
                <div
                  key={step.key}
                  className={`step ${done ? "done" : ""} ${current ? "current" : ""}`}
                >
                  <div className="step-icon">
                    <Icon size={18} />
                  </div>
                  <div className="step-label">
                    <strong>{step.label}</strong>
                    {current ? <span>Current status</span> : null}
                  </div>
                </div>
              );
            })}
          </section>

          <section className="panel order-info-panel">
            <div className="panel__header">
              <span className="eyebrow">Order summary</span>
              <h2 style={{ marginTop: 4 }}>Items</h2>
            </div>
            {parsedItems ? (
              <ul className="item-list">
                {parsedItems.map((item, index) => (
                  <li key={index}>
                    <span>{item.name}</span>
                    <span className="tabular">× {item.quantity}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted small">{order.item}</p>
            )}
            {order.comments ? <p className="info-note">Note: {order.comments}</p> : null}
            <div className="summary-divider" />
            <div className="summary-row summary-total">
              <span>Total paid</span>
              <strong className="tabular">{formatCurrency(order.sum_of_price)}</strong>
            </div>
            {["PENDING", "CONFIRMED"].includes(order.status) ? (
              <div className="panel-actions" style={{ marginTop: 14 }}>
                <button
                  type="button"
                  className="btn btn--outline btn--sm"
                  onClick={() => setConfirmOpen(true)}
                  disabled={cancelling}
                >
                  <XCircle size={16} /> Cancel order
                </button>
              </div>
            ) : null}
          </section>

          <section className="panel info-card">
            <h3>
              <Home size={16} aria-hidden="true" /> Delivering to
            </h3>
            <p className="info-strong">{order.customer?.name}</p>
            <p className="muted small">{order.customer?.address}</p>
            <p className="muted small">
              {order.customer?.campus_block}
              {order.customer?.campus_zone ? ` · ${order.customer.campus_zone}` : ""}
            </p>
            {order.customer?.phone ? (
              <p className="info-inline small">
                <Phone size={13} aria-hidden="true" /> {order.customer.phone}
              </p>
            ) : null}
          </section>

          <section className="panel info-card">
            <h3>
              <Store size={16} aria-hidden="true" /> Campus Outlet
            </h3>
            <p className="info-strong">{order.restaurant?.name || order.restaurant_name}</p>
            {order.restaurant ? (
              <>
                <p className="muted small">{order.restaurant.address}</p>
                <p className="info-inline small muted">
                  <MapPin size={13} aria-hidden="true" /> {order.restaurant.campus_block}
                  {order.restaurant.campus_zone ? ` · ${order.restaurant.campus_zone}` : ""}
                </p>
              </>
            ) : null}
          </section>

          {order.driver ? (
            <section className="panel info-card">
              <h3>
                <Bike size={16} aria-hidden="true" /> Your runner
              </h3>
              <p className="info-strong">{order.driver.name}</p>
              <p className="muted small">
                {order.driver.campus_block}
                {order.driver.campus_zone ? ` · ${order.driver.campus_zone}` : ""}
              </p>
            </section>
          ) : null}
        </>
      )}

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Cancel order"
        footer={
          <>
            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={() => setConfirmOpen(false)}
            >
              Keep order
            </button>
            <button
              type="button"
              className="btn btn--danger btn--sm"
              onClick={cancelOrder}
              disabled={cancelling}
            >
              {cancelling ? "Cancelling…" : "Yes, cancel order"}
            </button>
          </>
        }
      >
        <p>
          Are you sure you want to cancel order <strong className="mono">#{order.order_no}</strong>?
        </p>
      </Modal>
    </div>
  );
}
