import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  MapPin,
  Pause,
  Play,
  Plus,
  Search,
  Sparkles,
  Store,
  Utensils,
} from "lucide-react";

import { WATER_THEMES, usePond } from "../context/PondContext";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import useTabIndicator from "../hooks/useTabIndicator";
import { formatCurrency, pluralize, topicStyle } from "../lib/format";
import ArrowGlyph from "./ArrowGlyph";
import AsciiWordmark from "./AsciiWordmark";
import FoodImage from "./FoodImage";

export default function HeroSection({
  user,
  query,
  onQueryChange,
  onSubmitSearch,
  stats,
  foods,
  restaurants,
}) {
  const { theme, setTheme, paused, togglePause, triggerPaw, triggerFeed, registerDim } =
    usePond();
  const { addItem } = useCart();
  const toast = useToast();

  const [dispatchTab, setDispatchTab] = useState("dishes");
  const [cursor, setCursor] = useState(0);

  const copyBodyRef = useRef(null);
  const dispatchRef = useRef(null);
  const dockRef = useRef(null);
  const tablistRef = useRef(null);

  const indicatorRef = useTabIndicator(tablistRef, dispatchTab);

  useEffect(() => {
    const cleanups = [
      registerDim(copyBodyRef.current),
      registerDim(dispatchRef.current),
      registerDim(dockRef.current),
    ];
    return () => cleanups.forEach((fn) => fn());
  }, [registerDim]);

  const featuredFoods = useMemo(() => {
    const available = (foods || []).filter((item) => !item.is_out_of_stock);
    const priced = available.filter((item) => item.price !== null && Number(item.price) > 0);
    return (priced.length ? priced : available).slice(0, 6);
  }, [foods]);

  const activeIndex = featuredFoods.length
    ? ((cursor % featuredFoods.length) + featuredFoods.length) % featuredFoods.length
    : 0;
  const activeDish = featuredFoods[activeIndex] ?? null;

  const topRestaurants = useMemo(() => (restaurants || []).slice(0, 3), [restaurants]);

  const handleThemePick = (themeId, event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setTheme(themeId, {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    });
  };

  const handleQuickAdd = (dish) => {
    addItem(dish, 1);
    toast.success(`${dish.name} added to cart`);
  };

  const primaryCta = user?.role === "restaurant"
    ? { to: "/restaurant", label: "Open kitchen dashboard" }
    : user?.role === "delivery"
      ? { to: "/delivery", label: "Open deliveries" }
      : { to: "/browse", label: "Explore menu" };

  return (
    <section className="hero" data-enter="true">
      <div className="container hero__inner">
        <div className="hero__copy">
          <AsciiWordmark text="InFOODsys" />

          <div ref={copyBodyRef} className="hero__copy-body">
            <div className="hero__lead-block">
              <h1>Chandigarh University food, ordered on campus.</h1>
              <p className="hero__lead">
                Explore cafés, food courts, and food vans across D6 South Campus, C1,
                Academic Blocks, and Zakir Hostel — all in one campus directory.
              </p>
            </div>

            <div className="hero__support-block">
              <form className="hero__search" role="search" onSubmit={onSubmitSearch}>
                <Search size={18} aria-hidden="true" />
                <input
                  value={query}
                  onChange={(event) => onQueryChange(event.target.value)}
                  placeholder="Search rolls, momos, thali, D6, or Anjali Cafe..."
                  aria-label="Search CU dishes or outlets"
                />
                <button type="submit" className="btn btn--primary">
                  Find food
                </button>
              </form>

              <div className="hero__actions">
                <Link to={primaryCta.to} className="btn btn--primary">
                  {primaryCta.label}
                  <ArrowGlyph />
                </Link>
                <a href="#feed" className="btn btn--ghost">
                  Browse CU outlets
                </a>
              </div>
            </div>

            <div className="hero__stats" aria-label="Campus directory totals">
              <span>
                <strong>{stats?.restaurants ?? "—"}</strong> CU outlets
              </span>
              <span>
                <strong>{stats?.zones ?? "—"}</strong> campus zones
              </span>
              <span>
                <strong>{stats?.foods ?? "—"}</strong> menu items
              </span>
              <span>
                <strong>{stats?.categories ?? "—"}</strong> categories
              </span>
            </div>
          </div>
        </div>

        <div className="hero__stage">
          <section
            ref={dispatchRef}
            className="hero__dispatch"
            aria-label="Live kitchen dispatch"
          >
            <div className="hero__dispatch-bar">
              <div
                ref={tablistRef}
                className="tabs tabs--inline m-has-ind"
                role="tablist"
                aria-label="Dispatch view"
                data-tab-variant="pill"
              >
                <span ref={indicatorRef} className="m-tab-ind" aria-hidden="true" />
                <button
                  type="button"
                  role="tab"
                  className="tab"
                  aria-selected={dispatchTab === "dishes"}
                  onClick={() => setDispatchTab("dishes")}
                >
                  Featured dishes
                </button>
                <button
                  type="button"
                  role="tab"
                  className="tab"
                  aria-selected={dispatchTab === "kitchens"}
                  onClick={() => setDispatchTab("kitchens")}
                >
                  Local outlets
                </button>
              </div>

              {dispatchTab === "dishes" && featuredFoods.length > 1 && (
                <div className="dispatch-nav">
                  <button
                    type="button"
                    className="icon-btn icon-btn--sm"
                    onClick={() => setCursor((c) => c - 1)}
                    aria-label="Previous dish"
                  >
                    <ChevronLeft size={14} aria-hidden="true" />
                  </button>
                  <span className="tabular">
                    {activeIndex + 1}/{featuredFoods.length}
                  </span>
                  <button
                    type="button"
                    className="icon-btn icon-btn--sm"
                    onClick={() => setCursor((c) => c + 1)}
                    aria-label="Next dish"
                  >
                    <ChevronRight size={14} aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>

            <div className="hero__dispatch-body">
              {dispatchTab === "dishes" ? (
                activeDish ? (
                  <article className="dispatch-dish">
                    <div className="dispatch-dish__row">
                      <div className="dispatch-dish__thumb">
                        <FoodImage src={activeDish.image} alt={activeDish.name} />
                      </div>
                      <div className="dispatch-dish__info">
                        <div className="dispatch-dish__top">
                          <span
                            className="chip chip--topic"
                            style={topicStyle(activeDish.category || "Special")}
                          >
                            {activeDish.category || "Special"}
                          </span>
                          <strong className="dispatch-dish__price tabular">
                            {activeDish.price !== null && activeDish.price !== undefined
                              ? formatCurrency(activeDish.price)
                              : "Price unlisted"}
                          </strong>
                        </div>
                        <Link
                          to={
                            activeDish.restaurant_id
                              ? `/restaurant/${activeDish.restaurant_id}`
                              : "/browse"
                          }
                          className="dispatch-project__title"
                        >
                          {activeDish.name}
                        </Link>
                        <p className="muted small">
                          {activeDish.restaurant_name}
                          {activeDish.restaurant_block ? ` · ${activeDish.restaurant_block}` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="dispatch-project__foot">
                      {(!user || user.role === "customer") &&
                      activeDish.price !== null &&
                      Number(activeDish.price) > 0 ? (
                        <button
                          type="button"
                          className="btn btn--primary btn--sm"
                          onClick={() => handleQuickAdd(activeDish)}
                        >
                          <Plus size={14} aria-hidden="true" /> Add to cart
                        </button>
                      ) : null}
                      <Link
                        to={
                          activeDish.restaurant_id
                            ? `/restaurant/${activeDish.restaurant_id}`
                            : "/browse"
                        }
                        className="dispatch-project__link"
                      >
                        Open kitchen menu
                        <ArrowGlyph />
                      </Link>
                    </div>
                  </article>
                ) : (
                  <div className="dispatch-project" aria-busy="true">
                    <div className="skeleton-line skeleton-line--sm" />
                    <div className="skeleton-line skeleton-line--lg" />
                    <div className="skeleton-line" />
                  </div>
                )
              ) : (
                <div className="dispatch-kitchens">
                  {topRestaurants.length === 0 ? (
                    <p className="muted small">Loading campus outlets…</p>
                  ) : (
                    topRestaurants.map((rest) => (
                      <Link
                        key={rest.id}
                        to={`/restaurant/${rest.id}`}
                        className="dispatch-kitchen-item"
                      >
                        <div className="dispatch-kitchen-item__thumb">
                          <FoodImage
                            src={rest.preview_images?.[0]}
                            alt={rest.name}
                          />
                        </div>
                        <div className="dispatch-kitchen-item__body">
                          <strong>{rest.name}</strong>
                          <span className="muted small">
                            <MapPin size={12} aria-hidden="true" /> {rest.campus_block}
                            {rest.campus_zone ? ` · ${rest.campus_zone}` : ""}
                          </span>
                        </div>
                        <span className="badge tabular">
                          {rest.rating ? `${rest.rating}★` : pluralize(rest.food_count ?? 0, "item", "items")}
                        </span>
                      </Link>
                    ))
                  )}
                  <Link to="/browse?tab=restaurants" className="dispatch-project__link">
                    <Store size={14} aria-hidden="true" /> All 31 CU outlets <ArrowGlyph />
                  </Link>
                </div>
              )}
            </div>
          </section>

          <div
            ref={dockRef}
            className="pond-dock"
            role="region"
            aria-label="ASCII Eats counter pass controls"
          >
            <div className="pond-dock__row">
              <div
                className="pond-dock__themes"
                role="radiogroup"
                aria-label="Service theme"
              >
                {WATER_THEMES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={theme === item.id}
                    className="pond-dock__theme-btn"
                    onClick={(event) => handleThemePick(item.id, event)}
                  >
                    <span
                      className="pond-dock__swatch"
                      style={{ background: item.swatch }}
                      aria-hidden="true"
                    />
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="pond-dock__controls">
                <button
                  type="button"
                  className="pond-dock__act"
                  onClick={() => triggerFeed()}
                  title="Drop a pinch of garnish onto the pass"
                >
                  <Sparkles size={13} aria-hidden="true" />
                  Garnish
                </button>
                <button
                  type="button"
                  className="pond-dock__act"
                  onClick={() => triggerPaw()}
                  title="Flip dishes with the chef's spatula"
                >
                  <Utensils size={13} aria-hidden="true" />
                  Spatula
                </button>
                <button
                  type="button"
                  className="pond-dock__act"
                  aria-pressed={paused}
                  onClick={togglePause}
                  title={paused ? "Resume pass" : "Pause pass"}
                >
                  {paused ? (
                    <Play size={13} aria-hidden="true" />
                  ) : (
                    <Pause size={13} aria-hidden="true" />
                  )}
                  {paused ? "Resume" : "Pause"}
                </button>
              </div>
            </div>

            <div className="pond-dock__hint">
              <span className="mouse-only">
                <b>Click counter</b> spatula · <b>Right-click</b> garnish
              </span>
              <span className="touch-only">
                <b>Tap counter</b> spatula · <b>Hold counter</b> garnish
              </span>
              <span>{paused ? "paused" : "pass live"}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
