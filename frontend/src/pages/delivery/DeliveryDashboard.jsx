import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bike,
  CheckCircle2,
  Clock,
  LocateFixed,
  MapPin,
  Navigation,
  Package,
  Phone,
  Store,
  Truck,
} from "lucide-react";

import { apiGet, apiPatch, apiPost } from "../../api/client";
import EmptyState from "../../components/EmptyState";
import { ErrorState, PageLoader } from "../../components/Loaders";
import MapView from "../../components/MapView";
import StatusBadge from "../../components/StatusBadge";
import { useToast } from "../../context/ToastContext";
import { formatCurrency, formatDate } from "../../lib/format";

export default function DeliveryDashboard() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [locating, setLocating] = useState(false);

  const load = useCallback(async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    try {
      const result = await apiGet("/delivery/dashboard/");
      setData(result);
      setError("");
    } catch (err) {
      setError(err.message || "Could not load your deliveries.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const orders = data?.orders || [];
  const active = useMemo(
    () => orders.filter((order) => !["DELIVERED", "CANCELLED"].includes(order.status)),
    [orders],
  );
  const completed = useMemo(
    () => orders.filter((order) => order.status === "DELIVERED"),
    [orders],
  );

  const updateStatus = async (order, status) => {
    setBusyId(order.id);
    try {
      await apiPatch(`/delivery/orders/${order.id}/status/`, { status });
      toast.success(
        status === "DELIVERED"
          ? "Order marked as delivered. Great job!"
          : "Order is out for delivery.",
      );
      load(false);
    } catch (err) {
      toast.error(err.message || "Could not update the order status.");
    } finally {
      setBusyId(null);
    }
  };

  const shareLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported by this browser.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          await apiPost("/delivery/location/", {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          });
          toast.success("Your live location has been shared.");
          load(false);
        } catch (err) {
          toast.error(err.message || "Could not update your location.");
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        toast.error("Location permission denied. Please allow location access.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  if (loading) return <PageLoader label="Loading your deliveries…" />;

  if (error || !data) {
    return (
      <div className="container page page--narrow">
        <ErrorState
          title="Could not load deliveries"
          message={error || "Please refresh and try again."}
          onRetry={() => load()}
        />
      </div>
    );
  }

  return (
    <div className="container page">
      <header className="page-head page-head__surface">
        <div>
          <span className="eyebrow">
            <Bike size={14} aria-hidden="true" /> Delivery dashboard
          </span>
          <h1>{data.profile.name}</h1>
          <p className="muted">
            {data.profile.place}, {data.profile.city} · {data.profile.email}
          </p>
        </div>
        <button
          type="button"
          className="btn btn--primary"
          onClick={shareLocation}
          disabled={locating}
        >
          {locating ? (
            <LocateFixed size={16} className="spin" />
          ) : (
            <Navigation size={16} />
          )}
          {locating ? "Locating…" : "Share live location"}
        </button>
      </header>

      <div className="stat-grid stat-grid-3">
        <div className="panel stat-card">
          <span className="stat-icon stat-icon--accent">
            <Truck size={18} />
          </span>
          <div>
            <span>Active deliveries</span>
            <strong className="tabular">{data.stats.active}</strong>
          </div>
        </div>
        <div className="panel stat-card">
          <span className="stat-icon stat-icon--green">
            <CheckCircle2 size={18} />
          </span>
          <div>
            <span>Completed</span>
            <strong className="tabular">{data.stats.completed}</strong>
          </div>
        </div>
        <div className="panel stat-card">
          <span className="stat-icon stat-icon--soft">
            <Package size={18} />
          </span>
          <div>
            <span>Total assigned</span>
            <strong className="tabular">{data.stats.total}</strong>
          </div>
        </div>
      </div>

      <header className="section-head">
        <div>
          <h2>Active deliveries</h2>
          <p className="muted small">Orders currently assigned to your route</p>
        </div>
      </header>

      {active.length === 0 ? (
        <EmptyState
          icon={Bike}
          title="No active deliveries"
          message="When a kitchen assigns an order to you it will appear here."
        />
      ) : (
        <div className="delivery-list">
          {active.map((order) => {
            const markers = [
              order.restaurant && {
                lat: order.restaurant.latitude,
                lng: order.restaurant.longitude,
                label: order.restaurant.name,
                type: "restaurant",
              },
              order.customer && {
                lat: order.customer.latitude,
                lng: order.customer.longitude,
                label: order.customer.name,
                type: "customer",
              },
              (order.driver || data.profile) && {
                lat: order.driver?.latitude ?? data.profile.latitude,
                lng: order.driver?.longitude ?? data.profile.longitude,
                label: "Your location",
                type: "driver",
              },
            ].filter(Boolean);

            return (
              <article className="panel delivery-card" key={order.id}>
                <div className="delivery-card-head">
                  <div>
                    <span className="order-no mono">#{order.order_no}</span>
                    <h3>{order.restaurant_name}</h3>
                    <p className="order-date muted small">
                      <Clock size={13} aria-hidden="true" /> {formatDate(order.date_time)}
                    </p>
                  </div>
                  <div className="row">
                    <StatusBadge status={order.status} />
                    <strong className="dash-order-price tabular">
                      {formatCurrency(order.sum_of_price)}
                    </strong>
                  </div>
                </div>

                <div className="delivery-grid">
                  <div className="delivery-map">
                    <MapView markers={markers} height={240} />
                  </div>
                  <div className="delivery-details">
                    <div className="delivery-detail-block">
                      <h4>
                        <MapPin size={13} aria-hidden="true" /> Pickup
                      </h4>
                      <strong>{order.restaurant?.name || order.restaurant_name}</strong>
                      <p className="muted small">
                        {order.restaurant?.address || "CU Outlet address"}
                        {order.restaurant?.campus_block ? `, ${order.restaurant.campus_block}` : ""}
                      </p>
                    </div>
                    <div className="delivery-detail-block">
                      <h4>
                        <Store size={13} aria-hidden="true" /> Drop-off
                      </h4>
                      <strong>{order.customer?.name}</strong>
                      <p className="muted small">
                        {order.customer?.address}
                        {order.customer?.campus_block ? `, ${order.customer.campus_block}` : ""}
                      </p>
                      {order.customer?.phone ? (
                        <p className="info-inline small">
                          <Phone size={13} aria-hidden="true" /> {order.customer.phone}
                        </p>
                      ) : null}
                    </div>
                    <div className="delivery-detail-block">
                      <h4>
                        <Package size={13} aria-hidden="true" /> Items
                      </h4>
                      <p className="small">{order.item}</p>
                      {order.comments ? (
                        <p className="info-note">Note: {order.comments}</p>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="delivery-actions">
                  {["PENDING", "CONFIRMED"].includes(order.status) ? (
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => updateStatus(order, "OUT_FOR_DELIVERY")}
                      disabled={busyId === order.id}
                    >
                      <Truck size={15} />
                      {busyId === order.id ? "Updating…" : "Start delivery"}
                    </button>
                  ) : null}
                  {order.status === "OUT_FOR_DELIVERY" ? (
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => updateStatus(order, "DELIVERED")}
                      disabled={busyId === order.id}
                    >
                      <CheckCircle2 size={15} />
                      {busyId === order.id ? "Updating…" : "Mark delivered"}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="btn btn--outline btn--sm"
                    onClick={shareLocation}
                    disabled={locating}
                  >
                    <LocateFixed size={15} /> Update location
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {completed.length > 0 ? (
        <>
          <header className="section-head" style={{ marginTop: 28 }}>
            <div>
              <h2>Completed deliveries</h2>
              <p className="muted small">Recent drop-offs completed on your account</p>
            </div>
          </header>
          <div className="delivery-completed-list">
            {completed.map((order) => (
              <article className="panel delivery-completed-card" key={order.id}>
                <div>
                  <span className="order-no mono">#{order.order_no}</span>
                  <h3>{order.customer?.name}</h3>
                  <p className="muted small">{order.item}</p>
                </div>
                <div className="row">
                  <StatusBadge status={order.status} />
                  <strong className="tabular">{formatCurrency(order.sum_of_price)}</strong>
                </div>
              </article>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
