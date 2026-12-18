import { useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  Bike,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Store,
  User,
} from "lucide-react";

import ArrowGlyph from "../components/ArrowGlyph";
import AuthLayout from "../components/AuthLayout";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import useTabIndicator from "../hooks/useTabIndicator";

const ROLE_TABS = [
  { key: "customer", label: "Customer", icon: User, demo: "demo@customer.com" },
  { key: "restaurant", label: "Restaurant", icon: Store, demo: "demo@restaurant.com" },
  { key: "delivery", label: "Delivery", icon: Bike, demo: "demo@delivery.com" },
];

export default function Login() {
  const [searchParams, setSearchParams] = useSearchParams();
  const role = searchParams.get("role") || "customer";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const tablistRef = useRef(null);
  const indicatorRef = useTabIndicator(tablistRef, role);

  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const activeTab = ROLE_TABS.find((tab) => tab.key === role) || ROLE_TABS[0];

  const switchRole = (nextRole) => {
    setError("");
    setSearchParams({ role: nextRole }, { replace: true });
  };

  const fillDemo = () => {
    setEmail(activeTab.demo);
    setPassword("demo1234");
    setError("");
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const user = await login(email.trim(), password, role);
      toast.success(`Welcome back, ${user.name || "friend"}!`);
      const from = location.state?.from;
      if (from && from !== "/login") navigate(from, { replace: true });
      else if (user.role === "restaurant") navigate("/restaurant", { replace: true });
      else if (user.role === "delivery") navigate("/delivery", { replace: true });
      else navigate("/browse", { replace: true });
    } catch (err) {
      setError(err.message || "Unable to sign in.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Sign in"
      title="Welcome back"
      subtitle="Choose your account type and sign in to continue."
      footer={
        <p>
          New to InFOODsys?{" "}
          <Link to={`/register?role=${role}`}>Create an account</Link>
        </p>
      }
    >
      <div
        ref={tablistRef}
        className="tabs tabs--inline role-tabs m-has-ind"
        role="tablist"
        aria-label="Account role"
        data-tab-variant="pill"
      >
        <span ref={indicatorRef} className="m-tab-ind" aria-hidden="true" />
        {ROLE_TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={role === tab.key}
              className="tab"
              onClick={() => switchRole(tab.key)}
            >
              <Icon size={14} aria-hidden="true" /> {tab.label}
            </button>
          );
        })}
      </div>

      <form onSubmit={onSubmit} className="form" style={{ marginTop: 18 }}>
        {error ? (
          <div className="form-error" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="field">
          <label htmlFor="login-email">Email address</label>
          <div className="input-with-icon">
            <Mail size={16} aria-hidden="true" />
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              required
              autoFocus
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="login-password">Password</label>
          <div className="input-with-icon">
            <Lock size={16} aria-hidden="true" />
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              className="icon-btn icon-btn--sm"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </div>

        <div className="row" style={{ justifyContent: "flex-end" }}>
          <Link to="/forgot-password" className="panel__link">
            Forgot password?
          </Link>
        </div>

        <button type="submit" className="btn btn--primary btn--block" disabled={submitting}>
          {submitting ? "Signing in…" : `Sign in as ${activeTab.label}`}
          {!submitting && <ArrowGlyph />}
        </button>
      </form>

      <div className="demo-box">
        <div>
          <strong>Try the demo {activeTab.label.toLowerCase()} account</strong>
          <code className="mono">{activeTab.demo} / demo1234</code>
        </div>
        <button type="button" className="btn btn--outline btn--sm" onClick={fillDemo}>
          Fill demo
        </button>
      </div>
    </AuthLayout>
  );
}
