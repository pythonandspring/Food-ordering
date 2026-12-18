import { UtensilsCrossed } from "lucide-react";

export default function EmptyState({
  icon,
  title,
  message,
  description,
  action,
}) {
  const IconComponent =
    typeof icon === "function" || (icon && typeof icon === "object" && icon.$$typeof)
      ? icon
      : null;
  const textBody = message || description;

  return (
    <div className="empty">
      <span className="empty__icon" aria-hidden="true">
        {IconComponent ? (
          <IconComponent size={24} />
        ) : typeof icon === "string" ? (
          <span>{icon}</span>
        ) : (
          <UtensilsCrossed size={24} />
        )}
      </span>
      <h3>{title}</h3>
      {textBody ? <p>{textBody}</p> : null}
      {action ? <div className="empty__action">{action}</div> : null}
    </div>
  );
}
