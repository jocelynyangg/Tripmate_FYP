import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import "../../styles/publicPackagesPage.css";
import { getCloudinaryImage, getImage } from "../../common/utils";
import TravelPackageCard from "../../components/TravelPackageCard";
import FilterModal from "./filterModal";
import Loading from "../../components/loading";
axios.defaults.withCredentials = true;

export default function PublicPackagesPage() {
  const navigate = useNavigate();

  const { type, value } = useParams();

  /* ===============================
     DATA
  =============================== */
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);

  const [allAgencies, setAllAgencies] = useState([]);

  /* ===============================
     FILTER STATES 
  =============================== */
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");


  const [selectedStyle, setSelectedStyle] = useState([]);
  const [selectedDestination, setSelectedDestination] = useState([]);
  const [selectedAgency, setSelectedAgency] = useState([]);

  const [maxPrice, setMaxPrice] = useState(0);
  const [priceRange, setPriceRange] = useState([0, 0]);

  const [includeQuoteBased, setIncludeQuoteBased] = useState(true);
  const [daysRange, setDaysRange] = useState([1, 30]);
  const [filterOpen, setFilterOpen] = useState(false);

  const [enquiryCount, setEnquiryCount] = useState(0);

  /* ENQUIRY */
  useEffect(() => {
    const syncEnquiryCount = () => {
      const stored =
        JSON.parse(sessionStorage.getItem("enquiry_packages")) || [];
      setEnquiryCount(stored.length);
    };

    // initial load
    syncEnquiryCount();

    // when user comes back to this tab/page
    window.addEventListener("focus", syncEnquiryCount);

    return () => {
      window.removeEventListener("focus", syncEnquiryCount);
    };
  }, []);


  /*FETCH PACKAGES*/
  useEffect(() => {
    async function loadPackages() {
      try {
        const res = await axios.get(
          "/public/packages"
        );

        const processed = await Promise.all(
          res.data.map(async pkg => {
            const normalizedPrice =
              typeof pkg.price === "number"
                ? pkg.price
                : typeof pkg.price === "string" && !isNaN(Number(pkg.price))
                  ? Number(pkg.price)
                  : null;

            if (pkg.agency?.avatar_url) {
              const avatarUrl = await getCloudinaryImage(pkg.agency.avatar_url);
              return {
                ...pkg,
                price: normalizedPrice,
                agency: { ...pkg.agency, avatar_url: avatarUrl }
              };
            }

            return { ...pkg, price: normalizedPrice };
          })
        );

        const numericPrices = processed
          .map(p => p.price)
          .filter(p => typeof p === "number" && p > 0);

        const computedMax = numericPrices.length
          ? Math.max(...numericPrices)
          : 0;

        setPackages(processed);
        setMaxPrice(computedMax);
        setPriceRange([0, computedMax]);
      } catch (err) {
        console.error("Failed to load packages", err);
      } finally {
        setLoading(false);
      }
    }

    loadPackages();
  }, []);


  /*  FETCH AGENCIES */
  useEffect(() => {
    async function loadAgencies() {
      try {
        const res = await axios.get(
          "/agencies"
        );
        setAllAgencies(res.data);
      } catch (err) {
        console.error("Failed to load agencies", err);
        setAllAgencies([]);
      }
    }

    loadAgencies();
  }, []);


  useEffect(() => {
    if (!type || !value) return;

    const decoded = decodeURIComponent(value);

    if (type === "agency") {
      setSelectedAgency([decoded]);
    }

    if (type === "destination") {
      setSelectedDestination([decoded]);
    }

    if (type === "style") {
      setSelectedStyle([decoded]);
    }
  }, [type, value]);


  /* OPTIONS */
  const travelStyles = [
    "Group Tours",
    "Free & Easy",
    "Private Tours",
    "Custom itinerary"
  ];

  const ALL_COUNTRIES = Array.from(
    new Set(packages.map(p => p.destination).filter(Boolean))
  );

  /* DYNAMIC SECTION TITLE */
  const getSectionTitle = () => {
    //  Destination (highest priority)
    if (selectedDestination.length === 1) {
      return `${selectedDestination[0]} Packages`;
    }

    //  Agency
    if (selectedAgency.length === 1) {
      return `Trips by ${selectedAgency[0]}`;
    }

    //  Search keyword
    if (search.trim()) {
      return `Search results for "${search}"`;
    }

    //  Default
    return "All Trips";
  };

  // LOCATION ALIASES 
  const DESTINATION_CANONICAL = {
    singapore: ["sg", "sgp", "sin"],
    hongkong: ["hk", "hkg"],
    unitedkingdom: ["uk", "gb", "britain"],
    unitedstates: ["us", "usa", "america"],
    japan: ["jp", "jpn"],
    southkorea: ["kr", "korea"],
    taiwan: ["tw", "roc"],
    china: ["cn", "prc"],
  };


  // NORMALIZER
  const normalizeText = text => {
    if (!text) return "";

    const cleaned = text
      .toLowerCase()
      .replace(/\s+/g, "")
      .replace(/[^a-z]/g, "");

    // Resolve aliases → canonical
    for (const [canonical, aliases] of Object.entries(DESTINATION_CANONICAL)) {
      if (cleaned === canonical || aliases.includes(cleaned)) {
        return canonical;
      }
    }

    return cleaned;
  };




  /*  FILTER LOGIC */
  const filteredPackages = packages.filter(pkg => {
    const normalize = v => v?.toLowerCase().trim();

    const normalizedSearch = normalizeText(search);
    const normalizedDestination = normalizeText(pkg.destination);
    const normalizedName = normalizeText(pkg.name);

    const matchesSearch =
      !search ||
      normalizedName.includes(normalizedSearch) ||
      normalizedDestination.includes(normalizedSearch);



    const matchesStyle =
      !selectedStyle.length ||
      selectedStyle.some(s =>
        normalize(pkg.style) === normalize(s)
      );

    const matchesDestination =
      !selectedDestination.length ||
      selectedDestination.some(d =>
        normalize(pkg.destination)?.includes(normalize(d))
      );

    const matchesAgency =
      !selectedAgency.length ||
      selectedAgency.some(a =>
        normalize(pkg.agency?.name) === normalize(a)
      );


    const matchesDays =
      pkg.days == null ||
      (pkg.days >= daysRange[0] && pkg.days <= daysRange[1]);


    let matchesPrice = true;

    if (typeof pkg.price === "number") {
      matchesPrice =
        pkg.price >= priceRange[0] && pkg.price <= priceRange[1];
    } else {
      matchesPrice = includeQuoteBased;
    }


    return (
      matchesSearch &&
      matchesStyle &&
      matchesDestination &&
      matchesAgency &&
      matchesDays &&
      matchesPrice
    );
  });

  /* RENDER */
  if (loading) return <Loading /> // <p style={{ padding: 40 }}>Loading packages…</p>;
  if (!packages.length)
    return <p style={{ padding: 40 }}>No packages available.</p>;

  return (
    <div className="public-packages-page">
      <section className="filter-section">
        {filterOpen && (
          <FilterModal
            onClose={() => setFilterOpen(false)}

            selectedStyle={selectedStyle}
            setSelectedStyle={setSelectedStyle}
            selectedDestination={selectedDestination}
            setSelectedDestination={setSelectedDestination}
            selectedAgency={selectedAgency}
            setSelectedAgency={setSelectedAgency}

            priceRange={priceRange}
            setPriceRange={setPriceRange}
            maxPrice={maxPrice}

            includeQuoteBased={includeQuoteBased}
            setIncludeQuoteBased={setIncludeQuoteBased}

            daysRange={daysRange}
            setDaysRange={setDaysRange}

            travelStyles={travelStyles}
            destinations={ALL_COUNTRIES}
            agencies={allAgencies.map(a => a.name)}
          />
        )}

        {/* CENTERED FILTER AREA */}
        <div className="filter-center">

          {/* FILTER BAR */}
          <div className="filter-bar">
            <button
              className="filter-btn"
              onClick={() => setFilterOpen(true)}
            >
              ☰ All filters
            </button>

            <input
              className="filter-search"
              placeholder="Search destination or tour"
              value={searchInput}
              onChange={e => setSearchInput(e.target.value)}
              onKeyDown={e => {
                if (e.key === "Enter") {
                  setSearch(searchInput);
                }
              }}
            />

            <button
              className={`enquiry-inline-btn ${enquiryCount ? "has-items" : ""}`}
              onClick={() => navigate("/enquiry")}
            >
              🧾
              <span>Enquiry</span>

              {enquiryCount > 0 && (
                <span className="enquiry-badge">{enquiryCount}</span>
              )}
            </button>
          </div>

          {/* ACTIVE FILTER CHIPS */}
          {(
            selectedStyle.length ||
            selectedDestination.length ||
            selectedAgency.length ||
            priceRange[1] < maxPrice ||
            !includeQuoteBased
          ) && (
              <div className="filter-chips">
                <span className="filter-chips-label">Active filters</span>

                <div className="filter-chips-list">

                  {/* DESTINATION */}
                  {selectedDestination.map(d => (
                    <span key={`dest-${d}`} className="filter-chip">
                      📍 {d}
                      <button
                        className="chip-remove"
                        onClick={() => {
                          setSelectedStyle([]);
                          navigate("/travelpackage");
                        }}
                      >
                        ×
                      </button>

                    </span>
                  ))}

                  {/* STYLE */}
                  {selectedStyle.map(style => (
                    <span key={`style-${style}`} className="filter-chip">
                      {style}
                      <button
                        className="chip-remove"
                        onClick={() =>
                          setSelectedStyle(prev => prev.filter(s => s !== style))
                        }
                      >
                        ×
                      </button>
                    </span>
                  ))}

                  {/* AGENCY */}
                  {selectedAgency.map(a => (
                    <span key={`agency-${a}`} className="filter-chip">
                      🏢 {a}
                      <button
                        className="chip-remove"
                        onClick={() => {
                          setSelectedAgency([]);
                          navigate("/travelpackage");
                        }}
                      >
                        ×
                      </button>

                    </span>
                  ))}

                  {/* CLEAR ALL */}
                  <button
                    className="clear-all-chip"
                    onClick={() => {
                      setSelectedDestination([]);
                      setSelectedStyle([]);
                      setSelectedAgency([]);
                      setPriceRange([0, maxPrice]);
                      setIncludeQuoteBased(true);
                      setSearch("");
                      setSearchInput("");

                      navigate("/travelpackage");
                    }}
                  >
                    Clear all
                  </button>
                </div>
              </div>


            )}

        </div>
      </section>

      <section className="package-section">
        <div className="package-section-header">
          <h2>{getSectionTitle()}</h2>

          {search && (
            <p
              className="back-link"
              onClick={() => {
                setSearch("");
                setSearchInput("");
              }}
            >
              ← Back to all Trips
            </p>
          )}
        </div>


        {/* EMPTY STATE */}
        {!filteredPackages.length && (
          <p style={{ padding: 40 }}>
            No trips found for <strong>{getSectionTitle()}</strong>
          </p>
        )}

        <div className="public-package-grid">
          {filteredPackages.map(pkg => (
            <TravelPackageCard
              key={pkg.id}
              pkg={pkg}
              showStatus
              onClick={() => navigate(`/packages/${pkg.id}`)}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
