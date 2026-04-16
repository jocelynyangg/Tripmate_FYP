import React from "react";
import { HiLocationMarker } from "react-icons/hi";
import ActionMenu from "./ActionMenu";
import "../styles/travelPackageCard.css";

function getPriceDisplay(pkg) {
  const hasPrice = Number(pkg.price) > 0;
  const hasNote = pkg.pricing_note && pkg.pricing_note.trim();

  if (pkg.style === "Custom Itinerary") {
    if (hasNote) return hasNote;
    if (hasPrice) return `From $${Number(pkg.price).toLocaleString()} per pax`;
    return "Custom pricing";
  }

  // All other styles
  if (hasPrice) {
    return `$${Number(pkg.price).toLocaleString()} per pax`;
  }

  return "";
}


export default function TravelPackageCard({ pkg, showStatus, onClick, actions }) {
  return (
    <div
      className={`travel-card ${onClick ? "clickable" : ""}`}
      onClick={onClick}
    >
      {/* IMAGE */}
      <div className="travel-card-image">
        {showStatus && pkg.style && (
          <span
            className={`travel-style-pill ${pkg.style
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "-")}`}
          >
            {pkg.style}
          </span>
        )}

        {/* PACKAGE ID TAG (Agency use) */}
        {showStatus && pkg.id && (
          <span className="package-id-tag">
            #{pkg.id}
          </span>
        )}

        <img src={pkg.cover_url} alt={pkg.name} />

        {/* IMAGE OVERLAY */}
        <div className="image-overlay">
          <h3>{pkg.name || "Untitled Package"}</h3>

          {pkg.destination && (
            <span className="overlay-location">
              <HiLocationMarker className="location-icon" />
              {pkg.destination}
            </span>
          )}
        </div>
      </div>

      {/* BODY */}
      <div className="travel-card-body">
        {/* DURATION */}
        <span className="card-duration">
          {pkg.days
            ? `${pkg.days} days / ${Math.max(pkg.days - 1, 0)} nights`
            : "Duration flexible"}
        </span>

        {/* BOTTOM ROW: AGENCY + PRICE */}
        <div className="card-footer">
          {pkg.agency && (
            <div className="agency-inline">
              {pkg.agency.avatar_url ? (
                <img src={pkg.agency.avatar_url} alt={pkg.agency.name} />
              ) : (
                <div className="agency-avatar-fallback">
                  {pkg.agency.name.charAt(0)}
                </div>
              )}
              <span>{pkg.agency.name}</span>
            </div>
          )}

        <span className="card-price">
          {getPriceDisplay(pkg)?.replace(" per pax", "")}
          {getPriceDisplay(pkg)?.includes("per pax") && (
            <span className="per-pax"> per pax</span>
          )}
        </span>

        </div>
      </div>

      {actions && (
        <div
          className="card-action-menu"
          onClick={(e) => e.stopPropagation()}
        >
          <ActionMenu actions={actions} />
        </div>
      )}

    </div>
  );
}
