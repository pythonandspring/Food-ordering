import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  IndianRupee,
  Package,
  Pencil,
  Phone,
  Plus,
  Store,
  Trash2,
  TrendingUp,
  UtensilsCrossed,
} from "lucide-react";

import { api, apiDelete, apiGet, apiPatch, apiPost } from "../../api/client";
import EmptyState from "../../components/EmptyState";
import FoodImage from "../../components/FoodImage";
import { ErrorState, PageLoader } from "../../components/Loaders";
import Modal from "../../components/Modal";
import StatusBadge, { STATUS_LABELS } from "../../components/StatusBadge";
import { useToast } from "../../context/ToastContext";
import useTabIndicator from "../../hooks/useTabIndicator";
import { formatCurrency, formatDate, topicStyle } from "../../lib/format";

const ORDER_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
];

function RestaurantOrderCard({ order, deliveryPersons, onChanged, onRequestDelete }) {
  const toast = useToast();
  const [status, setStatus] = useState(order.status);
  const [deliveryId, setDeliveryId] = useState("");
  const [busy, setBusy] = useState("");

  useEffect(() => {
    setStatus(order.status);
  }, [order.status]);

  useEffect(() => {
    const matched = deliveryPersons.find((person) => person.name === order.delivery_person);
    setDeliveryId(matched ? String(matched.id) : "");
  }, [order.delivery_person, deliveryPersons]);

  const updateStatus = async () => {
    setBusy("status");
    try {
      await apiPatch(`/restaurant/orders/${order.id}/status/`, { status });
      toast.success(`Order #${order.order_no} updated to ${STATUS_LABELS[status]}.`);
      onChanged();
    } catch (err) {
      toast.error(err.message || "Could not update order status.");
    } finally {
      setBusy("");
    }
  };

  const assignDelivery = async () => {
    if (!deliveryId) {
      toast.error("Choose a delivery partner first.");
      return;
    }
    setBusy("assign");
    try {
      await apiPost(`/restaurant/orders/${order.id}/assign/`, {
        delivery_user_id: Number(deliveryId),
      });
      toast.success("Delivery partner assigned.");
      onChanged();
    } catch (err) {
      toast.error(err.message || "Could not assign a delivery partner.");
    } finally {
      setBusy("");
    }
  };

  return (
    <article className="panel dash-order-card">
      <div className="dash-order-head">
        <div>
          <div className="dash-order-title">
            <span className="order-no mono">#{order.order_no}</span>
            <StatusBadge status={order.status} />
          </div>
          <p className="order-date muted small">
            <Clock size={13} aria-hidden="true" /> {formatDate(order.date_time)}
          </p>
        </div>
        <div className="dash-order-price tabular">{formatCurrency(order.sum_of_price)}</div>
      </div>

      <div className="dash-order-customer">
        <div>
          <strong>{order.customer?.name || "Customer"}</strong>
          <p className="muted small">
            {order.customer?.address}
            {order.customer?.campus_block ? `, ${order.customer.campus_block}` : ""}
          </p>
          {order.customer?.phone ? (
            <small className="info-inline muted">
              <Phone size={12} aria-hidden="true" /> {order.customer.phone}
            </small>
          ) : null}
        </div>
        <div className="dash-order-items">
          <strong>
            <Package size={15} aria-hidden="true" /> {order.item}
          </strong>
          {order.comments ? <p className="info-note">Note: {order.comments}</p> : null}
        </div>
      </div>

      <div className="dash-order-controls">
        <div className="control-group">
          <label className="mini-label">Order status</label>
          <div className="inline-control">
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              {ORDER_STATUSES.map((key) => (
                <option key={key} value={key}>
                  {STATUS_LABELS[key]}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={updateStatus}
              disabled={busy === "status" || status === order.status}
            >
              <CheckCircle2 size={14} /> {busy === "status" ? "Saving…" : "Update"}
            </button>
          </div>
        </div>

        <div className="control-group">
          <label className="mini-label">Assign rider</label>
          <div className="inline-control">
            <select value={deliveryId} onChange={(event) => setDeliveryId(event.target.value)}>
              <option value="">Select rider</option>
              {deliveryPersons.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name} {person.campus_block ? `· ${person.campus_block}` : ""}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={assignDelivery}
              disabled={busy === "assign"}
            >
              {busy === "assign" ? "Assigning…" : order.delivery_person ? "Reassign" : "Assign"}
            </button>
          </div>
          {order.delivery_person ? (
            <small className="assigned-note">Assigned to {order.delivery_person}</small>
          ) : null}
        </div>

        <button
          type="button"
          className="btn btn--danger btn--sm"
          onClick={() => onRequestDelete(order)}
        >
          <Trash2 size={14} /> Delete
        </button>
      </div>
    </article>
  );
}

export default function RestaurantDashboard() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("orders");
  const [orderFilter, setOrderFilter] = useState("ALL");

  const [menuModal, setMenuModal] = useState(null);
  const [itemForm, setItemForm] = useState({ name: "", price: "", category: "" });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const tablistRef = useRef(null);
  const tabIndicatorRef = useTabIndicator(tablistRef, `${tab}:${Boolean(data)}`);

  const load = useCallback(async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    try {
      const result = await apiGet("/restaurant/dashboard/");
      setData(result);
      setError("");
    } catch (err) {
      setError(err.message || "Could not load the dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!imageFile) return undefined;
    const objectUrl = URL.createObjectURL(imageFile);
    setImagePreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [imageFile]);

  const stats = data?.stats;
  const menu = data?.menu || [];
  const orders = data?.orders || [];
  const deliveryPersons = data?.delivery_persons || [];

  const filteredOrders = useMemo(() => {
    if (orderFilter === "ALL") return orders;
    return orders.filter((order) => order.status === orderFilter);
  }, [orders, orderFilter]);

  const openCreate = () => {
    setItemForm({ name: "", price: "", category: "" });
    setImageFile(null);
    setImagePreview("");
    setMenuModal({ mode: "create" });
  };

  const openEdit = (item) => {
    setItemForm({
      name: item.name,
      price: item.price !== null && item.price !== undefined ? String(Number(item.price).toFixed(0)) : "",
      category: item.category || "",
    });
    setImageFile(null);
    setImagePreview(item.image || "");
    setMenuModal({ mode: "edit", item });
  };

  const onImageChange = (event) => {
    const file = event.target.files?.[0] || null;
    setImageFile(file);
    if (!file) {
      setImagePreview(menuModal?.mode === "edit" ? menuModal.item?.image || "" : "");
    }
  };

  const submitItem = async (event) => {
    event.preventDefault();
    if (!itemForm.name || !itemForm.price || !itemForm.category) {
      toast.error("Please fill in name, price, and category.");
      return;
    }
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append("name", itemForm.name.trim());
      formData.append("price", itemForm.price);
      formData.append("category", itemForm.category.trim());
      if (imageFile) formData.append("image", imageFile);

      if (menuModal.mode === "edit") {
        await api(`/restaurant/menu/${menuModal.item.id}/`, {
          method: "PATCH",
          body: formData,
        });
        toast.success("Menu item updated.");
      } else {
        await api("/restaurant/menu/", { method: "POST", body: formData });
        toast.success("New dish added to your menu.");
      }
      setMenuModal(null);
      load(false);
    } catch (err) {
      toast.error(err.message || "Could not save the menu item.");
    } finally {
      setSaving(false);
    }
  };

  const toggleStock = async (item) => {
    try {
      await apiPost(`/restaurant/menu/${item.id}/toggle-stock/`);
      toast.success(`${item.name} marked as ${item.is_out_of_stock ? "in stock" : "out of stock"}.`);
      load(false);
    } catch (err) {
      toast.error(err.message || "Could not update stock.");
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.type === "order") {
        await apiDelete(`/restaurant/orders/${deleteTarget.item.id}/`);
        toast.success(`Order #${deleteTarget.item.order_no} deleted.`);
      } else {
        await apiDelete(`/restaurant/menu/${deleteTarget.item.id}/`);
        toast.success(`"${deleteTarget.item.name}" removed from menu.`);
      }
      setDeleteTarget(null);
      load(false);
    } catch (err) {
      toast.error(err.message || "Could not delete item.");
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <PageLoader label="Loading kitchen dashboard…" />;

  if (error || !data) {
    return (
      <div className="container page page--narrow">
        <ErrorState
          title="Could not load dashboard"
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
            <Store size={14} aria-hidden="true" /> Kitchen dashboard
          </span>
          <h1>{data.restaurant.name}</h1>
          <p className="muted">
            {data.restaurant.address} · {data.restaurant.campus_block}, {data.restaurant.campus_zone}
          </p>
        </div>
        <button type="button" className="btn btn--primary" onClick={openCreate}>
          <Plus size={16} /> Add new dish
        </button>
      </header>

      <div className="stat-grid">
        <div className="panel stat-card">
          <span className="stat-icon stat-icon--accent">
            <ClipboardList size={18} />
          </span>
          <div>
            <span>Total orders</span>
            <strong className="tabular">{stats.total_orders}</strong>
          </div>
        </div>
        <div className="panel stat-card">
          <span className="stat-icon stat-icon--gold">
            <Clock size={18} />
          </span>
          <div>
            <span>Pending</span>
            <strong className="tabular">{stats.status_counts.PENDING || 0}</strong>
          </div>
        </div>
        <div className="panel stat-card">
          <span className="stat-icon stat-icon--soft">
            <TrendingUp size={18} />
          </span>
          <div>
            <span>Out for delivery</span>
            <strong className="tabular">{stats.status_counts.OUT_FOR_DELIVERY || 0}</strong>
          </div>
        </div>
        <div className="panel stat-card">
          <span className="stat-icon stat-icon--green">
            <IndianRupee size={18} />
          </span>
          <div>
            <span>Revenue</span>
            <strong className="tabular">{formatCurrency(stats.revenue)}</strong>
          </div>
        </div>
        <div className="panel stat-card">
          <span className="stat-icon stat-icon--red">
            <AlertTriangle size={18} />
          </span>
          <div>
            <span>Out of stock</span>
            <strong className="tabular">{stats.out_of_stock_items}</strong>
          </div>
        </div>
      </div>

      <div className="feed-controls">
        <div
          ref={tablistRef}
          className="tabs tabs--inline m-has-ind"
          role="tablist"
          aria-label="Dashboard view"
          data-tab-variant="pill"
        >
          <span ref={tabIndicatorRef} className="m-tab-ind" aria-hidden="true" />
          <button
            type="button"
            role="tab"
            aria-selected={tab === "orders"}
            className="tab"
            onClick={() => setTab("orders")}
          >
            <ClipboardList size={14} aria-hidden="true" /> Orders ({orders.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "menu"}
            className="tab"
            onClick={() => setTab("menu")}
          >
            <UtensilsCrossed size={14} aria-hidden="true" /> Menu ({menu.length})
          </button>
        </div>
      </div>

      {tab === "orders" ? (
        <section>
          <div className="chip-row" style={{ marginBottom: 16 }}>
            {["ALL", ...ORDER_STATUSES].map((key) => (
              <button
                key={key}
                type="button"
                className={`chip ${orderFilter === key ? "is-active" : ""}`}
                onClick={() => setOrderFilter(key)}
              >
                {key === "ALL" ? "All orders" : STATUS_LABELS[key]}
              </button>
            ))}
          </div>

          {filteredOrders.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No orders here"
              message="New customer orders will appear in this list."
            />
          ) : (
            <div className="dash-orders">
              {filteredOrders.map((order) => (
                <RestaurantOrderCard
                  key={order.id}
                  order={order}
                  deliveryPersons={deliveryPersons}
                  onChanged={() => load(false)}
                  onRequestDelete={(target) =>
                    setDeleteTarget({ type: "order", item: target })
                  }
                />
              ))}
            </div>
          )}
        </section>
      ) : (
        <section>
          {menu.length === 0 ? (
            <EmptyState
              icon={UtensilsCrossed}
              title="Your menu is empty"
              message="Add your first dish so customers can start ordering."
              action={
                <button type="button" className="btn btn--primary" onClick={openCreate}>
                  <Plus size={16} /> Add dish
                </button>
              }
            />
          ) : (
            <div className="menu-manage-grid">
              {menu.map((item) => (
                <article
                  className={`panel menu-manage-card ${item.is_out_of_stock ? "is-out" : ""}`}
                  key={item.id}
                >
                  <div className="menu-manage-media">
                    <FoodImage src={item.image} alt={item.name} className="menu-manage-img" />
                    {item.is_out_of_stock ? (
                      <span className="stock-overlay">Out of stock</span>
                    ) : null}
                  </div>
                  <div className="menu-manage-body">
                    <div className="menu-manage-top">
                      <div>
                        <h3>{item.name}</h3>
                        <span
                          className="chip chip--topic"
                          style={topicStyle(item.category || "Special")}
                        >
                          {item.category}
                        </span>
                      </div>
                      <strong className="tabular">{formatCurrency(item.price)}</strong>
                    </div>
                    <div className="menu-manage-actions">
                      <button
                        type="button"
                        className="btn btn--outline btn--sm"
                        onClick={() => toggleStock(item)}
                      >
                        {item.is_out_of_stock ? "Mark in stock" : "Mark out of stock"}
                      </button>
                      <div className="row" style={{ gap: 4 }}>
                        <button
                          type="button"
                          className="icon-btn icon-btn--sm"
                          onClick={() => openEdit(item)}
                          aria-label={`Edit ${item.name}`}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn icon-btn--sm icon-btn--danger"
                          onClick={() => setDeleteTarget({ type: "dish", item })}
                          aria-label={`Delete ${item.name}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      <Modal
        open={Boolean(menuModal)}
        onClose={() => setMenuModal(null)}
        title={menuModal?.mode === "edit" ? "Edit dish" : "Add a new dish"}
      >
        <form className="form" onSubmit={submitItem}>
          <div className="field">
            <label htmlFor="dish-name">Dish name</label>
            <input
              id="dish-name"
              type="text"
              value={itemForm.name}
              onChange={(event) =>
                setItemForm((current) => ({ ...current, name: event.target.value }))
              }
              placeholder="e.g. Masala Dosa"
              required
            />
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="dish-price">Price (₹)</label>
              <input
                id="dish-price"
                type="number"
                min="1"
                step="0.01"
                value={itemForm.price}
                onChange={(event) =>
                  setItemForm((current) => ({ ...current, price: event.target.value }))
                }
                placeholder="120"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="dish-cat">Category</label>
              <input
                id="dish-cat"
                type="text"
                value={itemForm.category}
                onChange={(event) =>
                  setItemForm((current) => ({ ...current, category: event.target.value }))
                }
                placeholder="South Indian"
                required
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="dish-photo">
              Dish photo {menuModal?.mode === "edit" ? "(leave empty to keep current)" : ""}
            </label>
            <input
              id="dish-photo"
              type="file"
              accept="image/*"
              onChange={onImageChange}
            />
          </div>

          {imagePreview ? (
            <div className="image-preview">
              <FoodImage src={imagePreview} alt="Preview" className="image-preview-img" />
            </div>
          ) : null}

          <div className="form-actions">
            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={() => setMenuModal(null)}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn--primary btn--sm" disabled={saving}>
              {saving ? "Saving…" : menuModal?.mode === "edit" ? "Save changes" : "Add dish"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={deleteTarget?.type === "order" ? "Delete order" : "Remove dish"}
        footer={
          <>
            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn--danger btn--sm"
              onClick={confirmDelete}
              disabled={deleting}
            >
              {deleting ? "Removing…" : "Confirm delete"}
            </button>
          </>
        }
      >
        <p>
          {deleteTarget?.type === "order" ? (
            <>
              Delete order <strong className="mono">#{deleteTarget.item.order_no}</strong>? This
              cannot be undone.
            </>
          ) : (
            <>
              Remove <strong>{deleteTarget?.item?.name}</strong> from your menu?
            </>
          )}
        </p>
      </Modal>
    </div>
  );
}
