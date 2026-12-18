import { displayName, initials, mineralHue } from "../lib/format";

export default function Avatar({ user, name, size = "md", className = "" }) {
  const label = name || displayName(user);
  return (
    <span
      className={`avatar avatar--${size} avatar--initials ${className}`.trim()}
      style={{ "--avatar-hue": mineralHue(user?.email || label || "user") }}
      role="img"
      aria-label={`${label} avatar`}
    >
      {initials(label)}
    </span>
  );
}
