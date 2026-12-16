import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Save, ShieldCheck, UserRound } from "lucide-react";

import { apiGet } from "../api/client";
import Avatar from "../components/Avatar";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { displayName } from "../lib/format";

export default function Profile() {
  const { user, updateProfile } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({});
  const [zones, setZones] = useState([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    setForm({
      name: user.name || "",
      restaurantName: user.restaurantName || "",
      phone: user.phone || "",
      restaurantContact: user.phone || "",
      address: user.address || "",
      campus_zone: user.campus_zone || "",
      campus_block: user.campus_block || "",
    });
  }, [user]);

  useEffect(() => {
    apiGet("/locations/zones/", { auth: false }).then(setZones).catch(() => {});
  }, []);

  const blockSuggestions =
    zones.find((z) => z.id === form.campus_zone)?.blocks || [];

  const update = (field) => (event) => {
    setSaved(false);
    setForm((current) => ({ ...current, [field]: event.target.value }));
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const payload = {
        campus_zone: form.campus_zone,
        campus_block: form.campus_block,
        address: form.address,
      };
      if (user.role === "restaurant") {
        payload.restaurantName = form.restaurantName;
        payload.restaurantContact = form.restaurantContact;
      } else {
        payload.name = form.name;
        if (user.role === "customer") payload.phone = form.phone;
      }
      await updateProfile(payload);
      setSaved(true);
      toast.success("Profile updated successfully.");
    } catch (err) {
      setError(err.message || "Could not update your profile.");
    } finally {
      setSaving(false);
    }
  };

  if (!user) return null;

  return (
    <div className="container page page--narrow">
      <header className="page-head">
        <div>
          <span className="eyebrow">
            <UserRound size={14} aria-hidden="true" /> Account
          </span>
          <h1>Your profile</h1>
          <p className="muted">Keep your contact and delivery location details up to date.</p>
        </div>
      </header>

      <section className="profile-header panel" style={{ marginBottom: 20 }}>
        <div className="profile-header__cover" aria-hidden="true" />
        <div className="profile-header__body">
          <Avatar user={user} size="xl" className="profile-header__avatar" />
          <div className="profile-header__info">
            <span className="profile-header__eyebrow">{user.role} account</span>
            <h1>{displayName(user)}</h1>
            <div className="profile-header__meta">
              <span>
                <ShieldCheck size={14} aria-hidden="true" /> {user.email}
              </span>
              {user.campus_block ? (
                <span>
                  {user.campus_block}
                  {user.campus_zone ? ` · ${user.campus_zone}` : ""}
                </span>
              ) : null}
            </div>
          </div>
          <div className="profile-header__actions">
            <span className="badge">{user.role}</span>
          </div>
        </div>
      </section>

      <form className="panel form" onSubmit={onSubmit}>
        <header className="panel__header">
          <h2>Contact &amp; address</h2>
          {saved ? (
            <span className="inline-success">
              <CheckCircle2 size={14} /> Saved
            </span>
          ) : null}
        </header>

        {error ? (
          <div className="form-error" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        {user.role === "restaurant" ? (
          <div className="field">
            <label htmlFor="prof-rest">Restaurant name</label>
            <input
              id="prof-rest"
              type="text"
              value={form.restaurantName || ""}
              onChange={update("restaurantName")}
              required
            />
          </div>
        ) : (
          <div className="field">
            <label htmlFor="prof-name">Full name</label>
            <input
              id="prof-name"
              type="text"
              value={form.name || ""}
              onChange={update("name")}
              required
            />
          </div>
        )}

        <div className="field-row">
          <div className="field">
            <label htmlFor="prof-email">Email address</label>
            <input id="prof-email" type="email" value={user.email} disabled />
          </div>
          {user.role === "customer" ? (
            <div className="field">
              <label htmlFor="prof-phone">Phone number</label>
              <input
                id="prof-phone"
                type="tel"
                value={form.phone || ""}
                onChange={update("phone")}
              />
            </div>
          ) : user.role === "restaurant" ? (
            <div className="field">
              <label htmlFor="prof-contact">Contact number</label>
              <input
                id="prof-contact"
                type="tel"
                value={form.restaurantContact || ""}
                onChange={update("restaurantContact")}
              />
            </div>
          ) : (
            <div />
          )}
        </div>

        <div className="field">
          <label htmlFor="prof-address">Campus room / landmark / counter</label>
          <input
            id="prof-address"
            type="text"
            value={form.address || ""}
            onChange={update("address")}
            required
          />
        </div>

        <div className="field-row">
          <div className="field">
            <label htmlFor="prof-zone">CU Campus zone</label>
            <select
              id="prof-zone"
              value={form.campus_zone || ""}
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
          </div>
          <div className="field">
            <label htmlFor="prof-block">Campus block / hostel</label>
            <input
              id="prof-block"
              type="text"
              list="profile-block-suggestions"
              value={form.campus_block || ""}
              onChange={update("campus_block")}
              required
            />
            <datalist id="profile-block-suggestions">
              {blockSuggestions.map((block) => (
                <option key={block} value={block} />
              ))}
            </datalist>
          </div>
        </div>

        <div className="form-actions">
          <button type="submit" className="btn btn--primary" disabled={saving}>
            <Save size={16} /> {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>
    </div>
  );
}
