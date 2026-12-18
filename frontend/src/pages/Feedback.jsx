import { useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, Heart, MessageSquareHeart, Send, Star } from "lucide-react";

import { apiPost } from "../api/client";
import ArrowGlyph from "../components/ArrowGlyph";
import EmptyState from "../components/EmptyState";
import { useToast } from "../context/ToastContext";

export default function Feedback() {
  const [stars, setStars] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [comments, setComments] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const toast = useToast();

  const onSubmit = async (event) => {
    event.preventDefault();
    setError("");
    if (stars < 1) {
      setError("Please select a star rating.");
      return;
    }
    setLoading(true);
    try {
      await apiPost("/feedback/", { stars, comments });
      setSubmitted(true);
      toast.success("Thanks for your feedback!");
    } catch (err) {
      setError(err.message || "Could not submit feedback.");
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div className="container page page--narrow">
        <EmptyState
          icon={Heart}
          title="Thank you for your feedback!"
          message="Your rating helps local kitchens and riders improve every delivery."
          action={
            <Link to="/browse" className="btn btn--primary">
              Back to menu <ArrowGlyph />
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="container page page--narrow">
      <header className="page-head page-head__surface">
        <div>
          <span className="eyebrow">
            <MessageSquareHeart size={14} aria-hidden="true" /> Feedback
          </span>
          <h1>Rate your experience</h1>
          <p className="muted">Tell us how your ordering and delivery experience went.</p>
        </div>
      </header>

      <div className="panel">
        <form onSubmit={onSubmit} className="form">
          {error ? (
            <div className="form-error" role="alert">
              <AlertCircle size={16} aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : null}

          <div className="field">
            <label>Overall rating</label>
            <div className="star-picker" role="radiogroup" aria-label="Star rating">
              {[1, 2, 3, 4, 5].map((value) => {
                const active = value <= (hovered || stars);
                return (
                  <button
                    key={value}
                    type="button"
                    className={`star-btn ${active ? "active" : ""}`}
                    onMouseEnter={() => setHovered(value)}
                    onMouseLeave={() => setHovered(0)}
                    onClick={() => setStars(value)}
                    aria-label={`${value} star${value > 1 ? "s" : ""}`}
                  >
                    <Star size={28} fill={active ? "currentColor" : "none"} />
                  </button>
                );
              })}
              {stars > 0 ? <span className="star-label mono tabular">{stars} / 5</span> : null}
            </div>
          </div>

          <div className="field">
            <label htmlFor="feedback-comments">Your comments</label>
            <textarea
              id="feedback-comments"
              rows={6}
              value={comments}
              onChange={(event) => setComments(event.target.value)}
              placeholder="What did you love? What could we improve?"
              required
            />
          </div>

          <div className="form-actions">
            <button type="submit" className="btn btn--primary" disabled={loading}>
              <Send size={16} /> {loading ? "Submitting…" : "Submit feedback"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
