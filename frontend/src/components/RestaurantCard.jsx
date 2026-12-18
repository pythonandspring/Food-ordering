import { Link } from "react-router-dom";
import { Clock, MapPin, Star, UtensilsCrossed } from "lucide-react";

import { pluralize, topicStyle } from "../lib/format";
import ArrowGlyph from "./ArrowGlyph";
import FoodImage from "./FoodImage";

export default function RestaurantCard({ restaurant }) {
  const images = restaurant.preview_images?.filter(Boolean) || [];
  const hasRatedScore = restaurant.rating !== null && restaurant.rating !== undefined;

  return (
    <article className="restaurant-card">
      <Link
        to={`/restaurant/${restaurant.id}`}
        className="restaurant-card__media"
        aria-label={`View ${restaurant.name} details`}
      >
        {images.length > 0 ? (
          <div className="restaurant-collage">
            {images.slice(0, 3).map((src, index) => (
              <FoodImage
                key={`${src}-${index}`}
                src={src}
                alt={restaurant.name}
                className="collage-img"
              />
            ))}
          </div>
        ) : (
          <div className="restaurant-collage collage-empty">
            <UtensilsCrossed size={28} aria-hidden="true" />
          </div>
        )}
        <span className="restaurant-count tabular">
          {restaurant.priced_food_count > 0
            ? `${restaurant.priced_food_count} orderable`
            : restaurant.food_count > 0
              ? pluralize(restaurant.food_count, "listed item", "listed items")
              : "CU Directory"}
        </span>
      </Link>

      <div className="restaurant-card__body">
        <div className="restaurant-card__head">
          <Link to={`/restaurant/${restaurant.id}`} className="restaurant-card__title">
            {restaurant.name}
          </Link>
          <p className="restaurant-location">
            <MapPin size={14} aria-hidden="true" />
            <span>
              {restaurant.campus_block}
              {restaurant.campus_zone ? ` · ${restaurant.campus_zone}` : ""}
            </span>
          </p>
        </div>

        <div className="chip-row">
          {hasRatedScore ? (
            <span className="badge tabular">
              <Star size={12} aria-hidden="true" /> {restaurant.rating}/5 ({restaurant.review_count})
            </span>
          ) : null}
          {restaurant.is_takeaway_only ? (
            <span className="badge">Takeaway only</span>
          ) : null}
          {restaurant.approx_cost ? (
            <span className="badge">{restaurant.approx_cost}</span>
          ) : null}
        </div>

        {restaurant.opening_hours ? (
          <p className="muted small" style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Clock size={12} aria-hidden="true" />
            <span>{restaurant.opening_hours}</span>
          </p>
        ) : null}

        {restaurant.categories?.length ? (
          <div className="chip-row">
            {restaurant.categories.slice(0, 3).map((category) => (
              <span
                className="chip chip--topic"
                style={topicStyle(category)}
                key={category}
              >
                {category}
              </span>
            ))}
          </div>
        ) : null}

        <div className="restaurant-card__foot">
          <Link to={`/restaurant/${restaurant.id}`} className="btn btn--outline btn--sm btn--block">
            View outlet &amp; menu <ArrowGlyph />
          </Link>
        </div>
      </div>
    </article>
  );
}
