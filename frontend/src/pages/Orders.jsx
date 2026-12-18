import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, MapPin, Package, XCircle } from "lucide-react";

import { apiGet, apiPost } from "../api/client";
import ArrowGlyph from "../components/ArrowGlyph";
import EmptyState from "../components/EmptyState";
import { ErrorState, SkeletonCard } from "../components/Loaders";
import Modal from "../components/Modal";
import StatusBadge from "../components/StatusBadge";
import { useToast } from "../context/ToastContext";
import useTabIndicator from "../hooks/useTabIndicator";
import { formatCurrency, formatDate } from "../lib/format";

const FILTERS = [
  { key: "all", label: "All orders" },
  { key: "active", label: "Active" },
  { key: "DELIVERED", label: "Delivered" },
  { key: "CANCELLED", label: "Cancelled" },
];

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [confirmOrder, setConfirmOrder] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const toast = useToast();

  const tablistRef = useRef(null);
  const indicatorRef = useTabIndicator(tablistRef, filter);

  const load = () => {
    setLoading(true);
    apiGet("/customer/orders/")
      .then((data) => {
        setOrders(data);
        setError("");
      })
      .catch((err) => setError(err.message || "Could not load your orders."))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const cancelOrder = async () => {
    if (!confirmOrder) return;
    const order = confirmOrder;
    setCancelling(order.id);
    try {
      const data = await apiPost(`/customer/orders/${order.id}/cancel/`);
      setOrders((current) =>
        current.map((item) => (item.id === order.id ? data.order : item)),
      );
      toast.success("Order cancelled.");
      setConfirmOrder(null);
    } catch (err) {
      toast.error(err.message || "Could not cancel the order.");
    } finally {
      setCancelling(null);
    }
  };

  const visibleOrders = orders.filter((order) => {
    if (filter === "all") return true;
    if (filter === "active") {
      return ["PENDING", "CONFIRMED", "OUT_FOR_DELIVERY"].includes(order.status);
    }
    return order.status === filter;
  });

  return (
    <div className="container page">
      <header className="page-head page-head__surface">
        <div>
          <span className="eyebrow">Order history</span>
          <h1>My orders</h1>
          <p className="muted">Track active deliveries and revisit past favourites.</p>
        </div>
        <Link to="/browse" className="btn btn--primary">
          Order something new <ArrowGlyph />
        </Link>
      </header>

      <div className="feed-controls">
        <div
          ref={tablistRef}
          className="tabs tabs--inline m-has-ind"
          role="tablist"
          aria-label="Order filter"
          data-tab-variant="pill"
        >
          <span ref={indicatorRef} className="m-tab-ind" aria-hidden="true" />
          {FILTERS.map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={filter === item.key}
              className="tab"
              onClick={() => setFilter(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <span className="muted small mono tabular">
          {loading ? "Loading…" : `${visibleOrders.length} orders`}
        </span>
      </div>

      {loading ? (
        <div className="stack">
          <SkeletonCard variant="sm" />
          <SkeletonCard variant="sm" />
          <SkeletonCard variant="sm" />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : visibleOrders.length === 0 ? (
        <EmptyState
          icon={Package}
          title={orders.length === 0 ? "No orders yet" : "No orders in this view"}
          message={
            orders.length === 0
              ? "When you place an order it will show up here with live tracking."
              : "Try selecting a different filter."
          }
          action={
            orders.length === 0 ? (
              <Link to="/browse" className="btn btn--primary">
                Browse dishes <ArrowGlyph />
              </Link>
            ) : null
          }
        />
      ) : (
        <div className="orders-list">
          {visibleOrders.map((order) => (
            <article className="panel order-card" key={order.id}>
              <div className="order-card-top">
                <div>
                  <span className="order-no mono">#{order.order_no}</span>
                  <h3>{order.restaurant_name}</h3>
                  <p className="order-date muted small">
                    <CalendarClock size={14} aria-hidden="true" /> {formatDate(order.date_time)}
                  </p>
                </div>
                <StatusBadge status={order.status} />
              </div>

              <div className="order-card-body">
                <p className="order-items">
                  <Package size={15} aria-hidden="true" /> {order.item}
                </p>
                {order.comments ? (
                  <p className="order-note muted small">
                    <MapPin size={14} aria-hidden="true" /> Note: {order.comments}
                  </p>
                ) : null}
              </div>

              <div className="order-card-footer">
                <div className="order-price">
                  <span className="muted small">Total</span>
                  <strong className="tabular">{formatCurrency(order.sum_of_price)}</strong>
                </div>
                <div className="row row--wrap">
                  {["PENDING", "CONFIRMED"].includes(order.status) ? (
                    <button
                      type="button"
                      className="btn btn--danger btn--sm"
                      onClick={() => setConfirmOrder(order)}
                      disabled={cancelling === order.id}
                    >
                      <XCircle size={14} /> Cancel
                    </button>
                  ) : null}
                  <Link to={`/orders/${order.id}`} className="btn btn--primary btn--sm">
                    Track order <ArrowGlyph />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(confirmOrder)}
        onClose={() => setConfirmOrder(null)}
        title="Cancel order"
        footer={
          <>
            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={() => setConfirmOrder(null)}
            >
              Keep order
            </button>
            <button
              type="button"
              className="btn btn--danger btn--sm"
              onClick={cancelOrder}
              disabled={Boolean(cancelling)}
            >
              {cancelling ? "Cancelling…" : "Yes, cancel order"}
            </button>
          </>
        }
      >
        <p>
          Cancel order <strong className="mono">#{confirmOrder?.order_no}</strong> from{" "}
          <strong>{confirmOrder?.restaurant_name}</strong>?
        </p>
      </Modal>
    </div>
  );
}
