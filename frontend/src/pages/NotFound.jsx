import { Link } from "react-router-dom";
import { Compass, Home } from "lucide-react";

export default function NotFound() {
  return (
    <div className="container page">
      <div className="not-found panel">
        <span className="not-found__code">404</span>
        <h1>Page not found</h1>
        <p className="muted">
          The page you're looking for may have moved or no longer exists. Return home or
          browse active menus.
        </p>
        <div className="row row--center">
          <Link to="/" className="btn btn--primary">
            <Home size={16} /> Back home
          </Link>
          <Link to="/browse" className="btn btn--outline">
            <Compass size={16} /> Browse dishes
          </Link>
        </div>
      </div>
    </div>
  );
}
