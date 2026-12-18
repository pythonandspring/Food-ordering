export const STATUS_LABELS = {
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

const PILL_CLASSES = {
  PENDING: "status-pill--pending",
  CONFIRMED: "status-pill--confirmed",
  OUT_FOR_DELIVERY: "status-pill--transit",
  DELIVERED: "status-pill--delivered",
  CANCELLED: "status-pill--cancelled",
};

export default function StatusBadge({ status, className = "" }) {
  const pillClass = PILL_CLASSES[status] || "status-pill--pending";
  return (
    <span className={`status-pill ${pillClass} ${className}`.trim()}>
      <span className="status-pill__dot" aria-hidden="true" />
      {STATUS_LABELS[status] || status}
    </span>
  );
}
