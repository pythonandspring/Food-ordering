import { useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, ArrowLeft, CheckCircle2, Mail } from "lucide-react";

import { apiPost } from "../api/client";
import ArrowGlyph from "../components/ArrowGlyph";
import AuthLayout from "../components/AuthLayout";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const data = await apiPost("/auth/forgot-password/", { email }, { auth: false });
      setMessage(data.message || "Check your email for a reset link.");
    } catch (err) {
      setError(err.message || "Could not send the reset email.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Password help"
      title="Forgot password?"
      subtitle="Enter your account email and we'll send you a secure reset link."
      footer={
        <p>
          Remembered it? <Link to="/login">Back to sign in</Link>
        </p>
      }
    >
      <Link to="/login" className="back-link" style={{ marginBottom: 14 }}>
        <ArrowLeft size={15} /> Back to sign in
      </Link>

      <form onSubmit={onSubmit} className="form">
        {error ? (
          <div className="form-error" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        {message ? (
          <div className="notice notice--success" role="status">
            <CheckCircle2 size={16} aria-hidden="true" />
            <span>{message}</span>
          </div>
        ) : null}

        <div className="field">
          <label htmlFor="forgot-email">Email address</label>
          <div className="input-with-icon">
            <Mail size={16} aria-hidden="true" />
            <input
              id="forgot-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              required
              autoFocus
            />
          </div>
        </div>

        <button type="submit" className="btn btn--primary btn--block" disabled={loading}>
          {loading ? "Sending…" : "Send reset link"}
          {!loading && <ArrowGlyph />}
        </button>
      </form>
    </AuthLayout>
  );
}
