import { useEffect, useRef } from "react";
import L from "leaflet";
import { MapPin } from "lucide-react";
import "leaflet/dist/leaflet.css";

const PIN_STYLES = {
  restaurant: { symbol: "K", color: "#e8784f" },
  customer: { symbol: "H", color: "#1e6b46" },
  driver: { symbol: "R", color: "#204c56" },
};

export default function MapView({ markers = [], height = 320 }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const validMarkers = markers.filter(
    (marker) =>
      marker &&
      Number.isFinite(Number(marker.lat)) &&
      Number.isFinite(Number(marker.lng)),
  );

  useEffect(() => {
    if (!containerRef.current || validMarkers.length === 0) return undefined;

    const points = validMarkers.map((marker) => [Number(marker.lat), Number(marker.lng)]);
    const map = L.map(containerRef.current, {
      center: points[0],
      zoom: 16,
      scrollWheelZoom: false,
    });
    mapRef.current = map;

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    validMarkers.forEach((marker) => {
      const pin = PIN_STYLES[marker.type] || { symbol: "P", color: "#1c1a17" };
      const icon = L.divIcon({
        className: "map-pin-wrapper",
        html: `<div class="map-pin" style="background:${pin.color}"><span>${pin.symbol}</span></div>`,
        iconSize: [34, 40],
        iconAnchor: [17, 38],
        popupAnchor: [0, -36],
      });
      L.marker([Number(marker.lat), Number(marker.lng)], { icon })
        .addTo(map)
        .bindPopup(`<strong>${marker.label || ""}</strong>`);
    });

    if (points.length > 1) {
      L.polyline(points, {
        color: "#e8784f",
        weight: 3,
        dashArray: "8 8",
        opacity: 0.85,
      }).addTo(map);
      map.fitBounds(L.latLngBounds(points).pad(0.25), { maxZoom: 17 });
    }

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [height, JSON.stringify(validMarkers)]);

  if (validMarkers.length === 0) {
    return (
      <div className="map-placeholder" style={{ height }}>
        <span className="empty__icon" aria-hidden="true">
          <MapPin size={22} />
        </span>
        <p>Map coordinates will appear once the locations are available.</p>
      </div>
    );
  }

  return <div ref={containerRef} className="map-view" style={{ height }} />;
}
