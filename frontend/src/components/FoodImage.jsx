import { useState } from "react";
import { UtensilsCrossed } from "lucide-react";

export default function FoodImage({ src, alt = "Dish", className = "" }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className={`food-image-fallback ${className}`.trim()} role="img" aria-label={alt}>
        <UtensilsCrossed size={24} aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}
