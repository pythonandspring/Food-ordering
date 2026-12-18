import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Bike, MapPin, Store, UtensilsCrossed } from "lucide-react";

import { usePond } from "../context/PondContext";
import BrandMark from "./BrandMark";
import WaterSwitch from "./WaterSwitch";

const FEATURES = [
  {
    icon: UtensilsCrossed,
    title: "31 CU campus outlets",
    text: "Explore cafés, food courts, hostels counters, and takeaway spots across Chandigarh University.",
  },
  {
    icon: MapPin,
    title: "Live campus tracking",
    text: "Follow every stage from kitchen confirmation to hostel or academic block drop-off.",
  },
  {
    icon: Store,
    title: "Built for campus roles",
    text: "Dedicated workspaces for CU students, campus outlets, and student delivery runners.",
  },
];

export default function AuthLayout({
  eyebrow = "InFOODsys account",
  title,
  subtitle,
  children,
  footer,
}) {
  const { registerDim } = usePond();
  const panelRef = useRef(null);

  useEffect(() => registerDim(panelRef.current), [registerDim]);

  return (
    <div className="auth-page">
      <aside className="auth-brand">
        <div className="auth-brand__top">
          <Link to="/" className="brand" aria-label="InFOODsys home">
            <BrandMark size={26} />
            <span className="brand__text">
              In<span>FOOD</span>sys
            </span>
          </Link>
          <WaterSwitch />
        </div>

        <div ref={panelRef} className="auth-brand__panel">
          <div className="auth-brand__copy">
            <span className="eyebrow">Chandigarh University · Gharuan</span>
            <h2>Campus outlets, stalls &amp; hostel bites in one place.</h2>
            <p>
              Browse Chandigarh University outlets by block and campus zone, order
              verified campus dishes, and track every campus delivery live.
            </p>
          </div>

          <ul className="auth-features">
            {FEATURES.map(({ icon: Icon, title: featureTitle, text }) => (
              <li key={featureTitle}>
                <span className="auth-features__icon">
                  <Icon size={18} aria-hidden="true" />
                </span>
                <span>
                  <strong>{featureTitle}</strong>
                  <small>{text}</small>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="auth-brand__foot">
          <Bike size={13} aria-hidden="true" /> Customer · Restaurant · Delivery platform
        </p>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <div className="auth-card__mobile-bar">
            <Link to="/" className="brand" aria-label="InFOODsys home">
              <BrandMark size={22} />
              <span className="brand__text">
                In<span>FOOD</span>sys
              </span>
            </Link>
            <WaterSwitch />
          </div>
          <header className="auth-card__head">
            <span className="auth-card__eyebrow">{eyebrow}</span>
            <h1>{title}</h1>
            {subtitle && <p>{subtitle}</p>}
          </header>
          {children}
          {footer && <footer className="auth-card__foot">{footer}</footer>}
        </div>
      </main>
    </div>
  );
}
