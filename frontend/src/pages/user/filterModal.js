import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";

import "../../styles/filterModal.css";

export default function FilterModal({
  onClose,

  selectedStyle,
  setSelectedStyle,
  selectedDestination,
  setSelectedDestination,
  selectedAgency,
  setSelectedAgency,

  priceRange,
  setPriceRange,
  maxPrice,

  includeQuoteBased,
  setIncludeQuoteBased,

  daysRange,
  setDaysRange,

  travelStyles,
  destinations,
  agencies
}) {

  /* TEMP STATES */
  const [tempStyle, setTempStyle] = useState([]);
  const [tempDestination, setTempDestination] = useState(selectedDestination || []);
  const [tempAgency, setTempAgency] = useState(selectedAgency || []);
  const [tempPriceRange, setTempPriceRange] = useState(priceRange ?? [0, maxPrice]);
  const [tempDaysRange, setTempDaysRange] = useState(daysRange);
  const [tempIncludeQuoteBased, setTempIncludeQuoteBased] = useState(true);
  const navigate = useNavigate();


  /* SYNC ON OPEN */
    useEffect(() => {
    setTempStyle(selectedStyle);
    setTempDestination(selectedDestination || []);
    setTempAgency(selectedAgency || []);
    setTempDaysRange(daysRange);
    setTempIncludeQuoteBased(includeQuoteBased);

    //  guard against null
    setTempPriceRange(priceRange ?? [0, maxPrice]);
    }, [selectedStyle, selectedDestination, selectedAgency, priceRange, daysRange, maxPrice]);



  return (
    <div className="filter-modal-backdrop">
      <div className="filter-modal">
        <div className="filter-modal-content">
            {/* HEADER */}
            <div className="filter-modal-header">
                <h3>Filters</h3>
                <button onClick={onClose}>✕</button>
            </div>

            {/* DESTINATION */}
            <div className="filter-group">
            <h4>Destination</h4>
                <div className="filter-options">
                    {destinations.map(d => (
                    <button
                        key={d}
                        className={tempDestination.includes(d) ? "active" : ""}
                        onClick={() => {
                        setTempDestination([d]);
                        navigate(`/travelpackage/destination/${encodeURIComponent(d)}`);
                        }}


                    >
                        {d}
                    </button>
                    ))}
                </div>
            </div>

            {/* STYLE */}
            <div className="filter-group">
            <h4>Travel style</h4>
                <div className="filter-options">
                    {travelStyles.map(style => (
                    <button
                        key={style}
                        className={tempStyle.includes(style) ? "active" : ""}
                        onClick={() => {
                        setTempStyle([style]);
                        navigate(`/travelpackage/style/${encodeURIComponent(style)}`);
                        }}

                        >
                        {style}
                    </button>

                    ))}
                </div>
            </div>

            {/* DURATION */}
            <div className="filter-group">
            <h4>Duration</h4>
            <label>{tempDaysRange[0]} – {tempDaysRange[1]} days</label>
            <input
                type="range"
                min="1"
                max="30"
                step="1"
                value={tempDaysRange[1]}
                onChange={e =>
                setTempDaysRange([1, Number(e.target.value)])
                }
            />
            </div>

            {/* PRICE */}
            <div className="filter-group">
            <h4>Price</h4>
            <label>
                $0 – ${(tempPriceRange?.[1] ?? maxPrice).toLocaleString()}
            </label>

            <input
                type="range"
                min={0}
                max={Math.max(1, maxPrice)}
                step={Math.max(1, Math.floor(maxPrice / 100))}
                value={tempPriceRange[1]}
                onChange={e =>
                setTempPriceRange([0, Number(e.target.value)])
                }
            />
            {/* QUOTE BASED */}
            <label className="checkbox-row">
                <input
                type="checkbox"
                checked={tempIncludeQuoteBased}
                onChange={e => setTempIncludeQuoteBased(e.target.checked)}
                />
                Include quote-based / custom packages
            </label>

            </div>

            {/* AGENCY */}
            <div className="filter-group">
                <h4>Agency</h4>
                <div className="filter-options">
                    {agencies.map(a => (
                    <button
                        key={a}
                        className={tempAgency.includes(a) ? "active" : ""}
                        onClick={() => {
                        setTempAgency([a]);
                        navigate(`/travelpackage/agency/${encodeURIComponent(a)}`);
                        }}


                    >
                        {a}
                    </button>
                    ))}
                </div>
            </div>
        </div>
                    {/* FOOTER */}
            <div className="filter-modal-footer">
            <button
                className="clear-btn"
                onClick={() => {
                    setTempStyle([]);
                    setTempDestination([]);
                    setTempAgency([]);
                    setTempDaysRange([1, 30]);
                    setTempPriceRange([0, maxPrice]);
                    setTempIncludeQuoteBased(true);

                    setSelectedStyle([]);
                    setSelectedDestination([]);
                    setSelectedAgency([]);
                    setDaysRange([1, 30]);
                    setPriceRange([0, maxPrice]);
                    setIncludeQuoteBased(true);
                }}
            >
                Clear all
            </button>

            <button
                className="apply-btn"
                onClick={() => {
                setSelectedStyle(tempStyle);
                setSelectedDestination(tempDestination);
                setSelectedAgency(tempAgency);
                setDaysRange(tempDaysRange);
                setPriceRange(tempPriceRange);
                setIncludeQuoteBased(tempIncludeQuoteBased);
                onClose();
                }}
            >
                Apply
            </button>
            </div>
      </div>
    </div>
  );
}
