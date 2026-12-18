import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AlertCircle, Bike, Store, User } from "lucide-react";

import { apiGet } from "../api/client";
import ArrowGlyph from "../components/ArrowGlyph";
import AuthLayout from "../components/AuthLayout";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import useTabIndicator from "../hooks/useTabIndicator";

const ROLE_TABS = [
  { key: "customer", label: "Customer", icon: User },
  { key: "restaurant", label: "Restaurant", icon: Store },
  { key: "delivery", label: "Delivery", icon: Bike },
];

const EMPTY_FORM = {
  name: "",
  restaurantName: "",
  email: "",
  password: "",
  phone: "",
  restaurantContact: "",
  address: "",
  campus_zone: "",
  campus_block: "",
};

export default function Register() {
  const [searchParams, setSearchParams] = useSearchParams();
  const role = searchParams.get("role") || "customer";
  const [form, setForm] = useState(EMPTY_FORM);
  const [zones, setZones] = useState([]);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const tablistRef = useRef(null);
  const indicatorRef = useTabIndicator(tablistRef, role);

  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    apiGet("/locations/zones/", { auth: false }).then(setZones).catch(() => {});
  }, []);

  const selectedZone = zones.find((z) => z.id === form.campus_zone);
  const blockSuggestions = selectedZone?.blocks || [];

  const update = (field) => (event) => {
    const value = event.target.value;
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
    setForm((current) => {
      const next = { ...current, [field]: value };
      if (field === "campus_zone") {
        next.campus_block = "";
      }
      return next;
    });
  };

  const switchRole = (nextRole) => {
    setError("");
    setFieldErrors({});
    setSearchParams({ role: nextRole }, { replace: true });
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setFieldErrors({});
    setSubmitting(true);

    const payload = {
      email: form.email.trim(),
      password: form.password,
      address: form.address.trim(),
      campus_zone: form.campus_zone,
      campus_block: form.campus_block.trim(),
    };
    if (role === "restaurant") {
      payload.restaurantName = form.restaurantName.trim();
      payload.restaurantContact = form.restaurantContact.trim();
    } else {
      payload.name = form.name.trim();
      if (role === "customer") payload.phone = form.phone.trim();
    }

    try {
      const user = await register(role, payload);
      toast.success(`Welcome to InFOODsys, ${user.name || "friend"}!`);
      if (role === "restaurant") navigate("/restaurant", { replace: true });
      else if (role === "delivery") navigate("/delivery", { replace: true });
      else navigate("/browse", { replace: true });
    } catch (err) {
      if (err.data && typeof err.data === "object" && !Array.isArray(err.data)) {
        setFieldErrors(err.data);
      }
      setError(err.message || "Could not create your account.");
    } finally {
      setSubmitting(false);
    }
  };

  const errMsg = (field) => {
    const msg = fieldErrors[field];
    return msg ? (Array.isArray(msg) ? msg[0] : String(msg)) : null;
  };

  return (
    <AuthLayout
      eyebrow="Create account"
      title="Get started"
      subtitle="Pick the account type that fits you best."
      footer={
        <p>
          Already have an account?{" "}
          <Link to={`/login?role=${role}`}>Sign in here</Link>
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

        {role === "restaurant" ? (
          <div className="field">
            <label htmlFor="reg-rest-name">Restaurant name</label>
            <input
              id="reg-rest-name"
              type="text"
              value={form.restaurantName}
              onChange={update("restaurantName")}
              placeholder="e.g. D6 Brew House"
              aria-invalid={Boolean(errMsg("restaurantName"))}
              required
              autoFocus
            />
            {errMsg("restaurantName") && (
              <span className="field__error">{errMsg("restaurantName")}</span>
            )}
          </div>
        ) : (
          <div className="field">
            <label htmlFor="reg-name">Full name</label>
            <input
              id="reg-name"
              type="text"
              value={form.name}
              onChange={update("name")}
              placeholder="Your name"
              aria-invalid={Boolean(errMsg("name"))}
              required
              autoFocus
            />
            {errMsg("name") && <span className="field__error">{errMsg("name")}</span>}
          </div>
        )}

        <div className="field-row">
          <div className="field">
            <label htmlFor="reg-email">Email address</label>
            <input
              id="reg-email"
              type="email"
              value={form.email}
              onChange={update("email")}
              placeholder="you@example.com"
              aria-invalid={Boolean(errMsg("email"))}
              required
            />
            {errMsg("email") && <span className="field__error">{errMsg("email")}</span>}
          </div>
          <div className="field">
            <label htmlFor="reg-password">Password</label>
            <input
              id="reg-password"
              type="password"
              value={form.password}
              onChange={update("password")}
              placeholder="At least 6 characters"
              aria-invalid={Boolean(errMsg("password"))}
              minLength={6}
              required
            />
            {errMsg("password") && <span className="field__error">{errMsg("password")}</span>}
          </div>
        </div>

        {role === "customer" ? (
          <div className="field">
            <label htmlFor="reg-phone">Phone number</label>
            <input
              id="reg-phone"
              type="tel"
              value={form.phone}
              onChange={update("phone")}
              placeholder="10-digit mobile number"
            />
            {errMsg("phone") && <span className="field__error">{errMsg("phone")}</span>}
          </div>
        ) : null}

        {role === "restaurant" ? (
          <div className="field">
            <label htmlFor="reg-contact">Contact number</label>
            <input
              id="reg-contact"
              type="tel"
              value={form.restaurantContact}
              onChange={update("restaurantContact")}
              placeholder="+91 98765 43210"
              aria-invalid={Boolean(errMsg("restaurantContact"))}
              required
            />
            {errMsg("restaurantContact") && (
              <span className="field__error">{errMsg("restaurantContact")}</span>
            )}
          </div>
        ) : null}

        <div className="field">
          <label htmlFor="reg-address">Hostel room / counter landmark (CU Gharuan)</label>
          <input
            id="reg-address"
            type="text"
            value={form.address}
            onChange={update("address")}
            placeholder="e.g. Tower B Room 312, Zakir Hostel or D6 Star Building"
            aria-invalid={Boolean(errMsg("address"))}
            required
          />
          {errMsg("address") && <span className="field__error">{errMsg("address")}</span>}
        </div>

        <div className="field-row">
          <div className="field">
            <label htmlFor="reg-zone">CU Campus zone</label>
            <select
              id="reg-zone"
              value={form.campus_zone}
              onChange={update("campus_zone")}
              required
            >
              <option value="">Select campus zone</option>
              {zones.map((zone) => (
                <option key={zone.id} value={zone.id}>
                  {zone.name}
                </option>
              ))}
            </select>
            {errMsg("campus_zone") && (
              <span className="field__error">{errMsg("campus_zone")}</span>
            )}
          </div>
          <div className="field">
            <label htmlFor="reg-block">Campus block / hostel</label>
            <input
              id="reg-block"
              type="text"
              list="block-suggestions"
              value={form.campus_block}
              onChange={update("campus_block")}
              placeholder="e.g. Zakir Boys Hostel or D6 Block"
              aria-invalid={Boolean(errMsg("campus_block"))}
              required
            />
            <datalist id="block-suggestions">
              {blockSuggestions.map((block) => (
                <option key={block} value={block} />
              ))}
            </datalist>
            {errMsg("campus_block") && (
              <span className="field__error">{errMsg("campus_block")}</span>
            )}
          </div>
        </div>

        <button type="submit" className="btn btn--primary btn--block" disabled={submitting}>
          {submitting ? "Creating account…" : `Create ${role} account`}
          {!submitting && <ArrowGlyph />}
        </button>
      </form>
    </AuthLayout>
  );
}
