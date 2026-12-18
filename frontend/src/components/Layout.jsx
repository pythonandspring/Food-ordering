import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Bike,
  ChevronDown,
  ClipboardList,
  Compass,
  LayoutDashboard,
  LogIn,
  LogOut,
  Mail,
  Menu,
  MessageSquareHeart,
  Search,
  ShoppingBag,
  Store,
  UserRound,
  UtensilsCrossed,
  X,
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import { displayName } from "../lib/format";
import Avatar from "./Avatar";
import BrandMark from "./BrandMark";
import CartDrawer from "./CartDrawer";
import PondBackground from "./PondBackground";
import ScrollToTop from "./ScrollToTop";
import WaterSwitch from "./WaterSwitch";

const BARE_ROUTES = ["/login", "/register", "/forgot-password", "/reset-password"];

export default function Layout({ children }) {
  const { user, loading, logout } = useAuth();
  const { count, openDrawer } = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef(null);
  const triggerRef = useRef(null);

  const bare = BARE_ROUTES.includes(location.pathname);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setQuery(location.pathname === "/browse" ? params.get("search") ?? "" : "");
    setMenuOpen(false);
    setUserMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!userMenuOpen) return undefined;
    const handleClick = (event) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setUserMenuOpen(false);
      }
    };
    const handleKey = (event) => {
      if (event.key === "Escape") {
        setUserMenuOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [userMenuOpen]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleKey = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [menuOpen]);

  const submitSearch = (event) => {
    event.preventDefault();
    const term = query.trim();
    navigate(term ? `/browse?search=${encodeURIComponent(term)}` : "/browse");
    setMenuOpen(false);
  };

  const handleLogout = async () => {
    setUserMenuOpen(false);
    await logout();
    toast.info("You have been logged out.");
    navigate("/");
  };

  const navLinks = [];
  if (!user) {
    navLinks.push({ to: "/", label: "Explore", icon: Compass, end: true });
    navLinks.push({ to: "/browse", label: "Menu", icon: UtensilsCrossed });
    navLinks.push({ to: "/contact", label: "Contact", icon: Mail });
  } else if (user.role === "restaurant") {
    navLinks.push({ to: "/restaurant", label: "Dashboard", icon: LayoutDashboard });
    navLinks.push({ to: "/browse", label: "Menu", icon: UtensilsCrossed });
    navLinks.push({ to: "/contact", label: "Contact", icon: Mail });
  } else if (user.role === "delivery") {
    navLinks.push({ to: "/delivery", label: "Deliveries", icon: Bike });
    navLinks.push({ to: "/contact", label: "Contact", icon: Mail });
  } else {
    navLinks.push({ to: "/browse", label: "Menu", icon: UtensilsCrossed });
    navLinks.push({ to: "/orders", label: "My orders", icon: ClipboardList });
    navLinks.push({ to: "/feedback", label: "Feedback", icon: MessageSquareHeart });
  }

  return (
    <div className="app">
      <PondBackground />
      <ScrollToTop />

      {!bare && (
        <header className="nav">
          <div className="container nav__inner">
            <Link to="/" className="brand" aria-label="InFOODsys home">
              <BrandMark size={26} />
              <span className="brand__text">
                In<span>FOOD</span>sys
              </span>
            </Link>

            <form className="nav__search" role="search" onSubmit={submitSearch}>
              <Search size={16} aria-hidden="true" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search biryani, dosa, kitchens…"
                aria-label="Search dishes or kitchens"
              />
              {query && (
                <button
                  type="button"
                  className="icon-btn icon-btn--sm"
                  onClick={() => {
                    setQuery("");
                    if (location.pathname === "/browse") navigate("/browse");
                  }}
                  aria-label="Clear search"
                >
                  <X size={14} />
                </button>
              )}
            </form>

            <nav className={`nav__links ${menuOpen ? "is-open" : ""}`} aria-label="Main navigation">
              {navLinks.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) => `nav__link ${isActive ? "is-active" : ""}`}
                >
                  <Icon size={16} aria-hidden="true" />
                  {label}
                </NavLink>
              ))}

              <div className="nav__mobile-auth">
                {user ? (
                  <>
                    <Link to="/profile" className="btn btn--outline btn--block">
                      <UserRound size={16} /> Profile
                    </Link>
                    <button type="button" className="btn btn--ghost btn--block" onClick={handleLogout}>
                      <LogOut size={16} /> Sign out
                    </button>
                  </>
                ) : (
                  <>
                    <Link to="/login" className="btn btn--outline btn--block">
                      Sign in
                    </Link>
                    <Link to="/register" className="btn btn--primary btn--block">
                      Join
                    </Link>
                  </>
                )}
              </div>

              <div className="nav__mobile-waters">
                <span className="muted small">Palette</span>
                <WaterSwitch />
              </div>
            </nav>

            <div className="nav__actions">
              <WaterSwitch className="nav__cta" />

              {(!user || user.role === "customer") && (
                <button
                  type="button"
                  className="icon-btn cart-btn"
                  onClick={openDrawer}
                  aria-label="Open cart"
                >
                  <ShoppingBag size={18} />
                  {count > 0 ? <span className="cart-count tabular">{count}</span> : null}
                </button>
              )}

              {loading ? (
                <span className="skeleton-avatar" aria-hidden="true" />
              ) : user ? (
                <div className="user-menu" ref={userMenuRef}>
                  <button
                    ref={triggerRef}
                    type="button"
                    className="user-menu__trigger"
                    onClick={() => setUserMenuOpen((open) => !open)}
                    aria-expanded={userMenuOpen}
                    aria-haspopup="menu"
                  >
                    <Avatar user={user} size="sm" />
                    <span className="user-menu__name">{displayName(user)}</span>
                    <ChevronDown size={15} aria-hidden="true" />
                  </button>

                  {userMenuOpen && (
                    <div className="user-menu__dropdown" role="menu">
                      <div className="user-menu__header">
                        <strong>{displayName(user)}</strong>
                        <span>{user.role} · {user.email}</span>
                      </div>
                      <Link to="/profile" className="user-menu__item" role="menuitem">
                        <UserRound size={16} aria-hidden="true" /> Profile
                      </Link>
                      {user.role === "restaurant" ? (
                        <Link to="/restaurant" className="user-menu__item" role="menuitem">
                          <Store size={16} aria-hidden="true" /> Kitchen dashboard
                        </Link>
                      ) : null}
                      {user.role === "delivery" ? (
                        <Link to="/delivery" className="user-menu__item" role="menuitem">
                          <Bike size={16} aria-hidden="true" /> Active deliveries
                        </Link>
                      ) : null}
                      {user.role === "customer" ? (
                        <>
                          <Link to="/orders" className="user-menu__item" role="menuitem">
                            <ClipboardList size={16} aria-hidden="true" /> My orders
                          </Link>
                          <Link to="/feedback" className="user-menu__item" role="menuitem">
                            <MessageSquareHeart size={16} aria-hidden="true" /> Feedback
                          </Link>
                        </>
                      ) : null}
                      <button
                        type="button"
                        className="user-menu__item user-menu__item--danger"
                        onClick={handleLogout}
                        role="menuitem"
                      >
                        <LogOut size={16} aria-hidden="true" /> Sign out
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="nav__auth">
                  <Link to="/login" className="btn btn--ghost btn--sm">
                    <LogIn size={15} aria-hidden="true" /> Sign in
                  </Link>
                  <Link to="/register" className="btn btn--primary btn--sm">
                    Join
                  </Link>
                </div>
              )}

              <button
                type="button"
                className="icon-btn nav__burger"
                onClick={() => setMenuOpen((open) => !open)}
                aria-label={menuOpen ? "Close menu" : "Open menu"}
                aria-expanded={menuOpen}
              >
                {menuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>
          </div>
        </header>
      )}

      <main className={`app__main ${bare ? "app__main--bare" : ""}`.trim()}>
        {children}
      </main>

      {!bare && (
        <footer className="footer">
          <div className="container footer__inner">
            <p>
              © {new Date().getFullYear()} InFOODsys · Chandigarh University (Gharuan) campus outlets
            </p>
            <nav className="footer__links" aria-label="Footer">
              <Link to="/browse">Dishes</Link>
              <Link to="/browse?tab=restaurants">Campus outlets</Link>
              <Link to="/contact">Contact</Link>
              <Link to="/login?role=restaurant">Outlet login</Link>
              <Link to="/login?role=delivery">Runner login</Link>
              <a href="/api/swagger/" target="_blank" rel="noreferrer">
                API docs
              </a>
            </nav>
          </div>
        </footer>
      )}

      <CartDrawer />
    </div>
  );
}
