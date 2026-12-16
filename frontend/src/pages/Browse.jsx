import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  MapPin,
  Search,
  SlidersHorizontal,
  Store,
  UtensilsCrossed,
  X,
} from "lucide-react";

import { apiGet } from "../api/client";
import EmptyState from "../components/EmptyState";
import FoodCard from "../components/FoodCard";
import { ErrorState, SkeletonCard } from "../components/Loaders";
import RestaurantCard from "../components/RestaurantCard";
import useTabIndicator from "../hooks/useTabIndicator";
import { topicStyle } from "../lib/format";

function Pagination({ page, pages, onChange }) {
  if (!pages || pages <= 1) return null;
  const numbers = Array.from({ length: pages }, (_, index) => index + 1).filter(
    (number) => number === 1 || number === pages || Math.abs(number - page) <= 1,
  );
  const items = [];
  numbers.forEach((number, index) => {
    if (index > 0 && number - numbers[index - 1] > 1) items.push("ellipsis");
    items.push(number);
  });

  return (
    <div className="pagination">
      <button
        type="button"
        className="btn btn--outline btn--sm"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        <ChevronLeft size={15} /> Prev
      </button>
      {items.map((item, index) =>
        item === "ellipsis" ? (
          <span key={`e-${index}`} className="pagination-ellipsis">
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            className={`page-pill tabular ${item === page ? "is-active" : ""}`}
            onClick={() => onChange(item)}
          >
            {item}
          </button>
        ),
      )}
      <button
        type="button"
        className="btn btn--outline btn--sm"
        disabled={page >= pages}
        onClick={() => onChange(page + 1)}
      >
        Next <ChevronRight size={15} />
      </button>
    </div>
  );
}

export default function Browse() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get("tab") || "dishes";
  const search = searchParams.get("search") || "";
  const category = searchParams.get("category") || "";
  const zone = searchParams.get("zone") || "";
  const sort = searchParams.get("sort") || "featured";
  const page = Number(searchParams.get("page") || 1);

  const [input, setInput] = useState(search);
  const [categories, setCategories] = useState([]);
  const [zones, setZones] = useState([]);
  const [data, setData] = useState({ results: [], count: 0, pages: 0, page: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const debounceRef = useRef(null);
  const tablistRef = useRef(null);
  const tabIndicatorRef = useTabIndicator(tablistRef, tab);

  useEffect(() => {
    setInput(search);
  }, [search]);

  useEffect(() => {
    apiGet("/foods/categories/", { auth: false }).then(setCategories).catch(() => {});
    apiGet("/locations/zones/", { auth: false }).then(setZones).catch(() => {});
  }, []);

  const updateParams = (changes, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(changes).forEach(([key, value]) => {
      if (value === "" || value === null || value === undefined) next.delete(key);
      else next.set(key, value);
    });
    if (resetPage) next.delete("page");
    setSearchParams(next, { replace: true });
  };

  const handleInput = (value) => {
    setInput(value);
    window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => updateParams({ search: value }), 350);
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const params = new URLSearchParams();
    params.set("page", page);
    if (search) params.set("search", search);
    if (zone) params.set("zone", zone);

    let endpoint;
    if (tab === "restaurants") {
      params.set("page_size", 12);
      if (sort) params.set("ordering", sort);
      endpoint = `/restaurants/?${params.toString()}`;
    } else {
      params.set("page_size", 12);
      if (category) params.set("category", category);
      if (sort) params.set("ordering", sort);
      endpoint = `/foods/?${params.toString()}`;
    }

    apiGet(endpoint, { auth: false })
      .then((result) => {
        if (!active) return;
        setData(result);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || "Could not load the menu.");
        setData({ results: [], count: 0, pages: 0, page: 1 });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [tab, search, category, zone, sort, page]);

  const selectedZoneName = zones.find((z) => z.id === zone)?.name || zone;
  const activeFilters = useMemo(
    () => [search && `“${search}”`, category, selectedZoneName].filter(Boolean),
    [search, category, selectedZoneName],
  );

  return (
    <div className="container page">
      <header className="page-head page-head__surface">
        <div>
          <span className="eyebrow">
            <UtensilsCrossed size={14} aria-hidden="true" /> Chandigarh University Directory
          </span>
          <h1>Campus food outlets &amp; menus</h1>
          <p className="muted">
            Search 31 confirmed CU Gharuan outlets, filter by campus zone or category, and order verified dishes.
          </p>
        </div>

        <div className="search-input browse-search">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            value={input}
            onChange={(event) => handleInput(event.target.value)}
            placeholder="Search momos, D6, Anjali Cafe, waffles..."
            aria-label="Search CU dishes or outlets"
          />
          {input ? (
            <button
              type="button"
              className="icon-btn icon-btn--sm"
              onClick={() => handleInput("")}
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          ) : null}
        </div>
      </header>

      <div className="feed-controls">
        <div
          ref={tablistRef}
          className="tabs tabs--inline m-has-ind"
          role="tablist"
          aria-label="Browse view"
          data-tab-variant="pill"
        >
          <span ref={tabIndicatorRef} className="m-tab-ind" aria-hidden="true" />
          <button
            type="button"
            role="tab"
            className="tab"
            aria-selected={tab === "dishes"}
            onClick={() => updateParams({ tab: "" })}
          >
            <UtensilsCrossed size={14} aria-hidden="true" /> Dishes
          </button>
          <button
            type="button"
            role="tab"
            className="tab"
            aria-selected={tab === "restaurants"}
            onClick={() => updateParams({ tab: "restaurants" })}
          >
            <Store size={14} aria-hidden="true" /> CU Outlets
          </button>
        </div>

        <div className="row row--wrap">
          <label className="filter-select">
            <MapPin size={14} aria-hidden="true" />
            <span className="sr-only">Filter by campus zone</span>
            <select
              value={zone}
              onChange={(event) => updateParams({ zone: event.target.value })}
            >
              <option value="">All campus zones</option>
              {zones.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.outlet_count})
                </option>
              ))}
            </select>
          </label>

          <label className="filter-select">
            <SlidersHorizontal size={14} aria-hidden="true" />
            <span className="sr-only">Sort catalog</span>
            <select
              value={sort}
              onChange={(event) => updateParams({ sort: event.target.value })}
            >
              <option value="featured">Featured &amp; verified</option>
              {tab === "restaurants" ? (
                <option value="rating">Highest Google/Zomato rating</option>
              ) : (
                <>
                  <option value="price_asc">Price: low to high</option>
                  <option value="price_desc">Price: high to low</option>
                </>
              )}
              <option value="name">Name A–Z</option>
            </select>
          </label>

          <span className="muted small mono tabular">
            {loading
              ? "Loading…"
              : `${data.count} ${tab === "dishes" ? "items" : "outlets"}`}
          </span>
        </div>
      </div>

      {tab === "dishes" && categories.length > 0 ? (
        <div className="chip-row category-row">
          <button
            type="button"
            className={`chip ${!category ? "is-active" : ""}`}
            onClick={() => updateParams({ category: "" })}
          >
            All cuisines
          </button>
          {categories.map((item) => {
            const active = category.toLowerCase() === item.toLowerCase();
            return (
              <button
                type="button"
                key={item}
                className={`chip chip--topic ${active ? "is-active" : ""}`}
                style={topicStyle(item)}
                onClick={() => updateParams({ category: item })}
              >
                {item}
              </button>
            );
          })}
        </div>
      ) : null}

      {activeFilters.length > 0 ? (
        <div className="active-filters">
          {search ? (
            <button type="button" onClick={() => handleInput("")}>
              Search: {search}
            </button>
          ) : null}
          {category ? (
            <button type="button" onClick={() => updateParams({ category: "" })}>
              Cuisine: {category}
            </button>
          ) : null}
          {selectedZoneName ? (
            <button type="button" onClick={() => updateParams({ zone: "" })}>
              Zone: {selectedZoneName}
            </button>
          ) : null}
          <button
            type="button"
            className="active-filters__clear"
            onClick={() =>
              setSearchParams(tab === "restaurants" ? { tab: "restaurants" } : {}, {
                replace: true,
              })
            }
          >
            Clear all
          </button>
        </div>
      ) : null}

      {loading ? (
        <div className={tab === "restaurants" ? "restaurant-grid" : "food-grid"}>
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={() => updateParams({}, false)} />
      ) : data.results.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No CU outlets or items found"
          message="Try a different search keyword, category, or campus zone."
          action={
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => setSearchParams({}, { replace: true })}
            >
              Reset filters
            </button>
          }
        />
      ) : tab === "restaurants" ? (
        <div className="restaurant-grid">
          {data.results.map((restaurant) => (
            <RestaurantCard key={restaurant.id} restaurant={restaurant} />
          ))}
        </div>
      ) : (
        <div className="food-grid">
          {data.results.map((food) => (
            <FoodCard key={food.id} food={food} />
          ))}
        </div>
      )}

      <Pagination
        page={data.page || page}
        pages={data.pages || 0}
        onChange={(nextPage) => updateParams({ page: nextPage }, false)}
      />
    </div>
  );
}
