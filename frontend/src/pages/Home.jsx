import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Bike,
  Clock,
  Layers,
  MapPin,
  ShieldCheck,
  Store,
  UtensilsCrossed,
} from "lucide-react";

import { apiGet } from "../api/client";
import ArrowGlyph from "../components/ArrowGlyph";
import FoodCard from "../components/FoodCard";
import HeroSection from "../components/HeroSection";
import { ErrorState, SkeletonCard } from "../components/Loaders";
import { useAuth } from "../context/AuthContext";
import { pluralize, topicStyle } from "../lib/format";

export default function Home() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [query, setQuery] = useState("");
  const [foods, setFoods] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [categories, setCategories] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [foodsData, restaurantsData, categoriesData, zonesData] = await Promise.all([
        apiGet("/foods/?page_size=6&available=1", { auth: false }),
        apiGet("/restaurants/?page_size=6", { auth: false }),
        apiGet("/foods/categories/", { auth: false }),
        apiGet("/locations/zones/", { auth: false }),
      ]);
      setFoods(foodsData.results || []);
      setRestaurants(restaurantsData.results || []);
      setCategories(Array.isArray(categoriesData) ? categoriesData : []);
      setStats({
        foods: foodsData.count ?? 0,
        restaurants: restaurantsData.count ?? 0,
        zones: Array.isArray(zonesData) ? zonesData.length : 0,
        categories: Array.isArray(categoriesData) ? categoriesData.length : 0,
      });
      setError(null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onSearch = (event) => {
    event.preventDefault();
    const term = query.trim();
    navigate(term ? `/browse?search=${encodeURIComponent(term)}` : "/browse");
  };

  return (
    <>
      <HeroSection
        user={user}
        query={query}
        onQueryChange={setQuery}
        onSubmitSearch={onSearch}
        stats={stats}
        foods={foods}
        restaurants={restaurants}
      />

      <div className="container feed-band" id="feed">
        <div className="layout-3">
          <aside className="layout-3__side">
            <section className="panel">
              <header className="panel__header">
                <h2>
                  <Layers size={16} aria-hidden="true" /> Cuisines
                </h2>
                <Link to="/browse" className="panel__link">
                  All
                </Link>
              </header>
              <ul className="topic-list">
                {categories.slice(0, 8).map((cat) => (
                  <li key={cat}>
                    <Link
                      to={`/browse?category=${encodeURIComponent(cat)}`}
                      className="topic-list__item"
                    >
                      <span className="topic-list__icon" style={topicStyle(cat)}>
                        <UtensilsCrossed size={13} aria-hidden="true" />
                      </span>
                      <span className="topic-list__name">{cat}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>

            <div className="panel cta-panel">
              <h2>Open your kitchen</h2>
              <p className="muted small">
                Publish dishes, toggle stock in one tap, and dispatch riders.
              </p>
              <Link
                to={user?.role === "restaurant" ? "/restaurant" : "/register?role=restaurant"}
                className="btn btn--primary btn--block"
              >
                <Store size={15} aria-hidden="true" />
                {user?.role === "restaurant" ? "Kitchen dashboard" : "Partner kitchen"}
              </Link>
            </div>
          </aside>

          <section className="layout-3__main" id="popular">
            <header className="section-head">
              <div>
                <h2>Campus picks at Chandigarh University</h2>
                <p className="muted small">
                  {loading
                    ? "Loading campus menu items…"
                    : `${pluralize(stats?.foods ?? foods.length, "item", "items")} across CU Gharuan`}
                </p>
              </div>
              <Link to="/browse" className="btn btn--primary btn--sm section-head__cta">
                View full catalog <ArrowGlyph />
              </Link>
            </header>

            {loading ? (
              <div className="food-grid">
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
              </div>
            ) : error ? (
              <ErrorState message={error.message} onRetry={loadData} />
            ) : (
              <div className="food-grid">
                {foods.map((food) => (
                  <FoodCard key={food.id} food={food} />
                ))}
              </div>
            )}
          </section>

          <aside className="layout-3__aside">
            <section className="panel">
              <header className="panel__header">
                <h2>
                  <Store size={16} aria-hidden="true" /> CU Outlets
                </h2>
                <Link to="/browse?tab=restaurants" className="panel__link">
                  View all 31
                </Link>
              </header>
              <div className="stack stack--tight">
                {restaurants.slice(0, 4).map((rest) => (
                  <Link
                    key={rest.id}
                    to={`/restaurant/${rest.id}`}
                    className="kitchen-mini-row"
                  >
                    <div>
                      <strong>{rest.name}</strong>
                      <small className="muted">
                        {rest.campus_block}
                        {rest.rating ? ` · ${rest.rating}★` : ""}
                      </small>
                    </div>
                    <span className="badge tabular">
                      {rest.priced_food_count > 0 ? `${rest.priced_food_count}₹` : rest.food_count}
                    </span>
                  </Link>
                ))}
              </div>
            </section>

            <section className="panel stack stack--tight">
              <header className="panel__header" style={{ marginBottom: 4 }}>
                <h2>
                  <ShieldCheck size={16} aria-hidden="true" /> How InFOODsys works
                </h2>
              </header>
              <div className="how-row">
                <Clock size={15} aria-hidden="true" />
                <span>Order across local menus in under a minute</span>
              </div>
              <div className="how-row">
                <MapPin size={15} aria-hidden="true" />
                <span>Track restaurant, drop-off &amp; rider pins live</span>
              </div>
            </section>

            <Link to="/register?role=delivery" className="panel panel--link explore-card">
              <span>
                <strong>Deliver with InFOODsys</strong>
                <small className="muted">
                  Pick up orders and share live location updates.
                </small>
              </span>
              <Bike size={18} aria-hidden="true" />
            </Link>
          </aside>
        </div>
      </div>
    </>
  );
}
