import { Minus, Plus, ShoppingBag } from "lucide-react";
import { Link } from "react-router-dom";

import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import { formatCurrency, topicStyle } from "../lib/format";
import FoodImage from "./FoodImage";

function isVeg(category = "", name = "") {
  const text = `${category} ${name}`.toLowerCase();
  if (
    text.includes("non veg") ||
    text.includes("chicken") ||
    text.includes("mutton") ||
    text.includes("fish") ||
    text.includes("egg") ||
    text.includes("prawn") ||
    text.includes("butter chicken") ||
    text.includes("tandoori")
  ) {
    if (text.includes("veg biryani") || text.includes("veg fried") || text.includes("paneer")) {
      return true;
    }
    return false;
  }
  return true;
}

export default function FoodCard({ food }) {
  const { addItem, setQuantity, quantityOf, openDrawer } = useCart();
  const toast = useToast();
  const quantity = quantityOf(food.id);
  const veg = isVeg(food.category, food.name);
  const outOfStock = food.is_out_of_stock;
  const hasPrice = food.price !== null && food.price !== undefined && Number(food.price) > 0;

  const handleAdd = () => {
    if (outOfStock || !hasPrice) return;
    addItem(food, 1);
    toast.success(`${food.name} added to cart`);
  };

  return (
    <article className={`food-card ${outOfStock ? "is-disabled" : ""}`}>
      <div className="food-card__media">
        <FoodImage src={food.image} alt={food.name} className="food-card__img" />
        <span
          className="chip chip--topic food-card__cat"
          style={topicStyle(food.category || "Special")}
        >
          {food.category || "Special"}
        </span>
        <span
          className={`diet-dot ${veg ? "veg" : "nonveg"}`}
          title={veg ? "Vegetarian" : "Non-vegetarian"}
          aria-label={veg ? "Vegetarian" : "Non-vegetarian"}
        />
        {outOfStock ? <div className="stock-overlay">Out of stock</div> : null}
      </div>

      <div className="food-card__body">
        <div className="food-card__top">
          {food.restaurant_id ? (
            <Link to={`/restaurant/${food.restaurant_id}`} className="food-card__restaurant">
              {food.restaurant_name}
            </Link>
          ) : (
            <span className="food-card__restaurant">{food.restaurant_name}</span>
          )}
          {food.restaurant_block ? (
            <span className="food-card__city">{food.restaurant_block}</span>
          ) : null}
        </div>

        <h3 className="food-card__title">{food.name}</h3>
        {food.description ? (
          <p className="muted small" style={{ marginTop: 2 }}>
            {food.description}
          </p>
        ) : null}

        <div className="food-card__footer">
          <div className="price tabular">
            {hasPrice ? formatCurrency(food.price) : <span className="muted small">Price unlisted</span>}
          </div>

          {!hasPrice ? (
            <Link
              to={food.restaurant_id ? `/restaurant/${food.restaurant_id}` : "/browse"}
              className="btn btn--outline btn--sm"
            >
              View outlet
            </Link>
          ) : quantity > 0 && !outOfStock ? (
            <div className="qty-stepper qty-sm">
              <button
                type="button"
                onClick={() => setQuantity(food.id, quantity - 1)}
                aria-label={`Decrease ${food.name}`}
              >
                <Minus size={14} />
              </button>
              <span className="tabular">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity(food.id, quantity + 1)}
                aria-label={`Increase ${food.name}`}
              >
                <Plus size={14} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={handleAdd}
              disabled={outOfStock}
            >
              <Plus size={15} aria-hidden="true" />
              Add
            </button>
          )}
        </div>

        {quantity > 0 && !outOfStock ? (
          <button type="button" className="food-card__cart-link" onClick={openDrawer}>
            <ShoppingBag size={13} aria-hidden="true" /> View cart ({quantity})
          </button>
        ) : null}
      </div>
    </article>
  );
}
