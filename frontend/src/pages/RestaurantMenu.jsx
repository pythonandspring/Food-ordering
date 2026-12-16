import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AlertCircle, ArrowLeft, Clock, MapPin, Phone, Star, Store, UtensilsCrossed } from "lucide-react";

import { apiGet } from "../api/client";
import EmptyState from "../components/EmptyState";
import FoodCard from "../components/FoodCard";
import FoodImage from "../components/FoodImage";
import { ErrorState, PageLoader } from "../components/Loaders";
import { pluralize, topicStyle } from "../lib/format";

export default function RestaurantMenu() {
  const { id } = useParams();
  const [restaurant, setRestaurant] = useState(null);
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiGet(`/restaurants/${id}/`, { auth: false })
      .then((data) => {
        if (active) setRestaurant(data);
      })
      .catch((err) => {
        if (active) setError(err.message || "Restaurant not found.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) return <PageLoader label="Loading kitchen menu…" />;

  if (error || !restaurant) {
    return (
      <div className="container page">
        <ErrorState title="Restaurant not found" message={error} />
        <div className="center">
          <Link to="/browse?tab=restaurants" className="btn btn--outline">
            Back to kitchens
          </Link>
        </div>
      </div>
    );
  }

  const categories = restaurant.categories || [];
  const visibleMenu = category
    ? restaurant.menu.filter((item) => item.category.toLowerCase() === category.toLowerCase())
    : restaurant.menu;

  return (
    <div className="container page">
      <Link to="/browse?tab=restaurants" className="back-link">
        <ArrowLeft size={15} /> Back to kitchens
      </Link>

      <section className="restaurant-hero panel">
        <div className="restaurant-hero__media">
          {restaurant.preview_images?.length ? (
            restaurant.preview_images.slice(0, 2).map((src, index) => (
              <FoodImage
                key={index}
                src={src}
                alt={restaurant.name}
                className="restaurant-hero__img"
              />
            ))
          ) : (
            <div className="food-image-fallback restaurant-hero__img">
              <UtensilsCrossed size={28} />
            </div>
          )}
        </div>

        <div className="restaurant-hero__info">
          <div className="row row--wrap" style={{ gap: 8 }}>
            <span className="eyebrow eyebrow--pill">
              <Store size={13} aria-hidden="true" /> {restaurant.campus_zone || "CU Campus"}
            </span>
            {restaurant.rating ? (
              <span className="badge tabular">
                <Star size={12} aria-hidden="true" /> {restaurant.rating}/5 ({restaurant.review_count} reviews)
              </span>
            ) : null}
            {restaurant.approx_cost ? (
              <span className="badge">{restaurant.approx_cost}</span>
            ) : null}
            {restaurant.is_takeaway_only ? (
              <span className="badge">Takeaway only</span>
            ) : null}
          </div>
          <h1>{restaurant.name}</h1>
          <div className="restaurant-meta">
            <span>
              <MapPin size={15} aria-hidden="true" /> {restaurant.address}
            </span>
            {restaurant.contact ? (
              <span>
                <Phone size={15} aria-hidden="true" /> {restaurant.contact}
              </span>
            ) : null}
            <span>
              <Clock size={15} aria-hidden="true" /> {restaurant.opening_hours || "Verify hours on campus"} ·{" "}
              {pluralize(restaurant.food_count ?? 0, "listed item", "listed items")}
            </span>
          </div>

          {restaurant.menu_summary ? (
            <p className="muted small" style={{ marginTop: 10 }}>
              {restaurant.menu_summary}
            </p>
          ) : null}

          {!restaurant.is_menu_verified ? (
            <div className="info-note" style={{ marginTop: 12, display: "flex", alignItems: "flex-start", gap: 8 }}>
              <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
              <span>
                New campus outlet profile — add priced dishes from your kitchen dashboard to start accepting orders.
              </span>
            </div>
          ) : null}

          {categories.length ? (
            <div className="chip-row">
              {categories.map((item) => (
                <span className="chip chip--topic" style={topicStyle(item)} key={item}>
                  {item}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      <header className="section-head">
        <div>
          <h2>Menu</h2>
          <p className="muted small">
            {pluralize(visibleMenu.length, "dish", "dishes")} available
          </p>
        </div>
        {categories.length ? (
          <div className="chip-row">
            <button
              type="button"
              className={`chip ${!category ? "is-active" : ""}`}
              onClick={() => setCategory("")}
            >
              All
            </button>
            {categories.map((item) => (
              <button
                type="button"
                key={item}
                className={`chip chip--topic ${category === item ? "is-active" : ""}`}
                style={topicStyle(item)}
                onClick={() => setCategory(item)}
              >
                {item}
              </button>
            ))}
          </div>
        ) : null}
      </header>

      {visibleMenu.length === 0 ? (
        <EmptyState
          icon={UtensilsCrossed}
          title="No itemized menu available in directory"
          message={
            restaurant.menu_summary ||
            "Public listings did not expose an itemized menu for this campus outlet."
          }
        />
      ) : (
        <div className="food-grid">
          {visibleMenu.map((food) => (
            <FoodCard key={food.id} food={food} />
          ))}
        </div>
      )}
    </div>
  );
}
