import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertCircle, CheckCircle2 } from "lucide-react";

import { apiPost } from "../api/client";
import ArrowGlyph from "../components/ArrowGlyph";
import AuthLayout from "../components/AuthLayout";

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const uid = searchParams.get("uid") || "";
  const token = searchParams.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (event) => {
    event.preventDefault();
    setError("");
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const data = await apiPost(
        "/auth/reset-password/",
        { uid, token, password },
        { auth: false },
      );
      setMessage(data.message || "Password reset successfully.");
    } catch (err) {
      setError(err.message || "Could not reset the password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="New password"
      title="Reset password"
      subtitle="Choose a new password for your account."
      footer={
        <p>
          Ready to log in? <Link to="/login">Go to sign in</Link>
        </p>
      }
    >
      {message ? (
        <div className="stack">
          <div className="notice notice--success" role="status">
            <CheckCircle2 size={16} aria-hidden="true" />
            <span>{message}</span>
          </div>
          <Link to="/login" className="btn btn--primary btn--block">
            Sign in <ArrowGlyph />
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="form">
          {error ? (
            <div className="form-error" role="alert">
              <AlertCircle size={16} aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : null}

          <div className="field">
            <label htmlFor="reset-pass">New password</label>
            <input
              id="reset-pass"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={6}
              required
              autoFocus
            />
          </div>

          <div className="field">
            <label htmlFor="reset-confirm">Confirm password</label>
            <input
              id="reset-confirm"
              type="password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              minLength={6}
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn--primary btn--block"
            disabled={loading || !uid || !token}
          >
            {loading ? "Saving…" : "Set new password"}
            {!loading && <ArrowGlyph />}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
