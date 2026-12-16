import { useState } from "react";
import { AlertCircle, CheckCircle2, Mail, MapPin, MessageSquare, Phone, Send } from "lucide-react";

import { apiPost } from "../api/client";
import { useToast } from "../context/ToastContext";

export default function Contact() {
  const [form, setForm] = useState({ name: "", email: "", subject: "" });
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const toast = useToast();

  const update = (field) => (event) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  const onSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await apiPost("/contact/", form, { auth: false });
      setSent(true);
      setForm({ name: "", email: "", subject: "" });
      toast.success("Message sent! We'll be in touch soon.");
    } catch (err) {
      setError(err.message || "Could not send your message.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container page">
      <header className="page-head page-head__surface">
        <div>
          <span className="eyebrow">Say hello</span>
          <h1>Contact us</h1>
          <p className="muted">Questions, partner inquiries, or order support? Write to us.</p>
        </div>
      </header>

      <div className="contact-grid">
        <div className="stack">
          <div className="panel contact-card">
            <span className="contact-card__icon">
              <Mail size={19} aria-hidden="true" />
            </span>
            <div>
              <h3>Email</h3>
              <p className="muted small mono">support@infoodsys.local</p>
            </div>
          </div>
          <div className="panel contact-card">
            <span className="contact-card__icon">
              <Phone size={19} aria-hidden="true" />
            </span>
            <div>
              <h3>Support line</h3>
              <p className="muted small mono">+91 98765 43210</p>
            </div>
          </div>
          <div className="panel contact-card">
            <span className="contact-card__icon">
              <MapPin size={19} aria-hidden="true" />
            </span>
            <div>
              <h3>Campus Hub</h3>
              <p className="muted small">Chandigarh University, Gharuan, Punjab 140413</p>
            </div>
          </div>
          <div className="notice">
            <MessageSquare size={17} aria-hidden="true" />
            <span>
              For order issues, include your order number so our team can assist faster.
            </span>
          </div>
        </div>

        <form className="panel form" onSubmit={onSubmit}>
          <header className="panel__header">
            <h2>Send a message</h2>
          </header>

          {error ? (
            <div className="form-error" role="alert">
              <AlertCircle size={16} aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : null}

          {sent ? (
            <div className="notice notice--success" role="status">
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>Thanks for reaching out! Your message has been received.</span>
            </div>
          ) : null}

          <div className="field-row">
            <div className="field">
              <label htmlFor="contact-name">Your name</label>
              <input
                id="contact-name"
                type="text"
                value={form.name}
                onChange={update("name")}
                placeholder="Your name"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="contact-email">Email address</label>
              <input
                id="contact-email"
                type="email"
                value={form.email}
                onChange={update("email")}
                placeholder="you@example.com"
                required
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="contact-msg">Message</label>
            <textarea
              id="contact-msg"
              rows={6}
              value={form.subject}
              onChange={update("subject")}
              placeholder="How can we help?"
              required
            />
          </div>

          <div className="form-actions">
            <button type="submit" className="btn btn--primary" disabled={loading}>
              <Send size={16} /> {loading ? "Sending…" : "Send message"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
