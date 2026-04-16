import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import "../../styles/agencyEnquiryDetail.css";
import axios from "axios";
import CustomDialog from "../../components/custom-dialog";
import CalculateCommission from "../../components/affiliate/calculate-commission";
axios.defaults.withCredentials = true;

function getBasePrice(pkg) {
    // Custom itinerary: always text-only
    if (pkg.style === "Custom Itinerary") {
        return pkg.pricing_note?.trim() || "To quote";
    }

    // All other packages: numeric base price
    if (pkg.base_price) {
        return `$${Number(pkg.base_price).toLocaleString()} per pax`;
    }

    return "Price on request";
}


function formatDate(date) {
    if (!date) return "—";
    return new Date(date).toLocaleDateString("en-SG", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}

export default function EnquiryDetailPage() {
    const { id } = useParams();
    const navigate = useNavigate();

    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedPackage, setSelectedPackage] = useState(null);
    const [error, setError] = useState(null);
    const [creating, setCreating] = useState(false);
    const [showCloseModal, setShowCloseModal] = useState(false);
    const [closeReason, setCloseReason] = useState("");
    const [closeNote, setCloseNote] = useState("");
    const [priceError, setPriceError] = useState(false);
    const [openCountCom, setOpenCountCom] = useState(false);
    const [affiliateId, setAffiliateId] = useState(0);
    const [affiliateDetails, setAffiliateDetails] = useState(null);


    const loadEnquiry = async () => {
        try {
            setLoading(true);
            const res = await axios.get(
                `/enquiries/${id}`
            );
            setData(res.data.enquiry || []);
        } catch (err) {
            setError(err.response?.data?.error || "Failed to load enquiry");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadEnquiry();
    }, [id]);

    const selectWinningPackage = async (packageId) => {
        try {
            setError(null);

            await axios.patch(
                `/enquiries/${id}/select-package`,
                { package_id: packageId }
            );

            setSelectedPackage(packageId);
            loadEnquiry();
        } catch (err) {
            setError(err.response?.data?.error || "Failed to select package");
        }
    };


    useEffect(() => {
        if (!data) return;

        const winner = data.find(pkg => pkg.is_winning);
        if (winner) {
            setAffiliateId(winner.affiliate_id)
            setSelectedPackage(winner.package_id);
        }
    }, [data]);

    useEffect(() => {
        if (!showCloseModal) return;

        const handleEsc = (e) => {
            if (e.key === "Escape") {
                setShowCloseModal(false);
                setCloseReason("");
                setCloseNote("");
                setError(null);
            }
        };

        window.addEventListener("keydown", handleEsc);
        return () => window.removeEventListener("keydown", handleEsc);
    }, [showCloseModal]);

    useEffect(() => {
        setPriceError(false);
        setError(null);
    }, [data]);

    const updateStatus = async (status, extra = {}) => {
        try {
            await axios.patch(
                `/enquiries/${id}/status`,
                { status, ...extra }
            );
            loadEnquiry();
        } catch (err) {
            setError(err.response?.data?.error || "Failed to update status");
        }
    };

    const enquiry = data?.[0];

    const totalPax =
        Number(enquiry?.adults || 0) +
        Number(enquiry?.children || 0) +
        Number(enquiry?.infants || 0);

    const selectedPkg = selectedPackage
        ? data.find(p => p.package_id === selectedPackage)
        : null;

    const quotedPriceNum =
        selectedPkg?.quoted_price != null
            ? Number(selectedPkg.quoted_price)
            : null;

    const basePriceNum =
        selectedPkg?.base_price != null
            ? Number(selectedPkg.base_price)
            : null;

    const pricePerPax =
        quotedPriceNum ??
        basePriceNum ??
        null;

    const totalPrice = pricePerPax * totalPax;

    // const isCustom = selectedPkg?.style === "Custom Itinerary";

    // const hasQuotedPrice = Number.isFinite(quotedPriceNum);
    // const hasNumericBasePrice = Number.isFinite(basePriceNum);

    const hasValidPrice = data.every(pkg => {
        const quoted =
            pkg.quoted_price !== null &&
            Number.isFinite(Number(pkg.quoted_price)) &&
            Number(pkg.quoted_price) > 0;

        const base =
            pkg.base_price !== null &&
            Number.isFinite(Number(pkg.base_price)) &&
            Number(pkg.base_price) > 0;

        // Custom itinerary MUST have quoted price
        if (pkg.style === "Custom Itinerary") {
            return quoted;
        }

        // Other packages: base OR quoted is fine
        return base || quoted;
    });



    const getEffectivePrice = (pkg) => {
        if (pkg.quoted_price) return pkg.quoted_price;
        if (pkg.base_price) return pkg.base_price;
        return null;
    };


    const isBooked = enquiry?.status === "booked";

    const checkAffiliate = async () => {
        try {
            const affiliate_id = affiliateId;

            if (affiliateId > 0) {
                const enquiry_id = id;
                const res = await axios.post(`/api/affiliate/check-affiliate`, { affiliate_id, enquiry_id });

                if (res.data.success) {
                    const data = res.data.data;
                    if (data) {
                        setOpenCountCom(true);
                        setAffiliateDetails({ ...data, value: totalPrice, enquiry_id: id });

                        return new Promise((resolve) => {
                            window.__affiliateResolved = resolve;
                        });

                    }
                }

                return true;
            }
            else {
                updateStatus("booked");
                return true;
            }

        } catch (err) {
            console.error("Affiliate check failed", err);
            return false;
        }
    }

    const handleCommissionSubmitted = () => {
        setOpenCountCom(false);
        if (window.__affiliateResolved) {
            window.__affiliateResolved(true);
            window.__affiliateResolved = null;
        }
        updateStatus("booked");
    }

    const createTrip = async () => {
        try {
            setCreating(true);
            setError(null);

            const res = await axios.post(
                `/api/trip/from-enquiry/${id}`
            );

            if (!res.data?.trip_id) {
                throw new Error("Failed to create trip");
            }

            await loadEnquiry();
            navigate(`/trip/plan/${res.data.trip_id}`);
        } catch (err) {
            setError(err.response?.data?.msg || err.message);
        } finally {
            setCreating(false);
        }
    };




    const handleUndo = async () => {
        if (!window.confirm("Undo last status change?")) return;

        try {
            await axios.patch(
                `/enquiries/${id}/undo`
            );
            loadEnquiry();
        } catch (err) {
            setError(err.response?.data?.error || "Cannot undo status");
        }
    };




    if (loading) return <p style={{ padding: 40 }}>Loading enquiry…</p>;
    if (!enquiry) return <p style={{ padding: 40 }}>Loading enquiry…</p>;

    return (
        <div className="enquiry-detail-page">
            <CustomDialog
                maxWidth="sm"   
                open={openCountCom}
                onClose={() => setOpenCountCom(false)}
                closeIcon={true}
            >
                <CalculateCommission details={affiliateDetails} setDetails={setAffiliateDetails} onSuccess={handleCommissionSubmitted} />
            </CustomDialog>

            {/* HEADER */}
            <div className="detail-header">
                <div>
                    <h1>Cust Name: {enquiry.first_name} {enquiry.last_name}</h1>
                    <span className={`status-pill ${enquiry.status}`}>
                        {enquiry.status}
                    </span>
                </div>
                <button className="btn-secondary" onClick={() => navigate(-1)}>
                    Back
                </button>
            </div>

            {/* ERROR MESSAGE */}
            {error && (
                <div className="error-banner">
                    {error}
                </div>
            )}

            {/* PACKAGES */}
            <section>
                <h3>Packages</h3>

                <div className="packages-grid">
                    {data.map(pkg => (
                        <div
                            key={pkg.package_id}
                            className={`mini-travel-card 
                                ${selectedPackage === pkg.package_id ? "selected" : ""}
                                ${enquiry.status === "booked" && !pkg.is_winning ? "booked-dim" : ""}
                            `}
                        >
                            {/* BOOKED BADGE */}
                            {pkg.is_winning && enquiry.status === "booked" && (
                                <span className="booked-badge">Booked Package</span>
                            )}

                            {/* PACKAGE ID */}
                            <span className="mini-package-id">
                                #{pkg.package_id}
                            </span>

                            {/* IMAGE */}
                            {pkg.cover_url && (
                                <>
                                    {pkg.affiliate_id > 0 && (
                                        <span className="status-pill referral">Referral</span>
                                    )}
                                    <div className="mini-card-image">
                                        <img
                                            src={pkg.cover_url}
                                            alt={pkg.package_name}
                                        />
                                    </div>
                                </>
                            )}

                            {/* CONTENT */}
                            <div className="mini-card-content">
                                <div className="mini-card-header">
                                    <div className="card-title-row">
                                        <strong>{pkg.package_name}</strong>

                                        <span className={`style-badge ${pkg.style?.toLowerCase().replace(/&/g, "and").replace(/\s/g, "-")}`}>
                                            {pkg.style}
                                        </span>
                                    </div>

                                    <span className="mini-location">
                                        📍 {pkg.destination || "—"}
                                    </span>
                                </div>

                                <div className="mini-card-meta">
                                    <span>{pkg.days || "—"} days / {pkg.nights || "—"} nights</span>
                                </div>

                                <div className="mini-card-price">
                                    {getBasePrice(pkg)}
                                </div>

                                <div className="mini-card-actions">
                                    {enquiry.status === "interested" && !isBooked && (
                                        <label className="select-winner">
                                            <input
                                                type="radio"
                                                checked={selectedPackage === pkg.package_id}
                                                onChange={() => {
                                                    selectWinningPackage(pkg.package_id);
                                                    setAffiliateId(pkg.affiliate_id)
                                                }}
                                            />
                                            Select
                                        </label>
                                    )}
                                </div>

                            </div>
                        </div>
                    ))}
                </div>
            </section>

            {["contacted", "interested", "booked"].includes(enquiry.status) && totalPax > 0 && (
                <section className="price-table-section">
                    <h3>Price Breakdown</h3>

                    <table className="price-table">
                        <thead>
                            <tr>
                                <th>Package</th>
                                <th>Base Price PP</th>
                                <th>Quoted Price PP</th>
                                <th>Pax</th>
                                <th>Total Price</th>
                            </tr>
                        </thead>

                        <tbody>
                            {data.map(pkg => (
                                <tr
                                    key={pkg.package_id}
                                    className={selectedPackage === pkg.package_id ? "selected" : ""}
                                >
                                    {/* Package */}
                                    <td>{pkg.package_name}</td>

                                    {/* Base price */}
                                    <td>{getBasePrice(pkg)}</td>

                                    {/* Quote */}
                                    <td>
                                        {enquiry.status === "contacted" ? (
                                            <input
                                                className={`quote-input ${priceError && pkg.style === "Custom Itinerary" && !pkg.quoted_price ? "input-error" : ""}`}

                                                placeholder="—"
                                                defaultValue={pkg.quoted_price || ""}
                                                onBlur={async (e) => {
                                                    await axios.patch(
                                                        `/enquiries/${id}/package/${pkg.package_id}/quote`,
                                                        {
                                                            quoted_price: e.target.value
                                                                ? Number(e.target.value)
                                                                : null
                                                        }
                                                    );
                                                    setPriceError(false);
                                                    setError(null);
                                                    loadEnquiry();
                                                }}
                                            />
                                        ) : (
                                            pkg.quoted_price
                                                ? `$${Number(pkg.quoted_price).toLocaleString()}`
                                                : "—"
                                        )}
                                    </td>

                                    {/* Pax */}
                                    <td>{totalPax}</td>

                                    {/* Total */}
                                    <td className="total-cell">
                                        {getEffectivePrice(pkg)
                                            ? `$${(getEffectivePrice(pkg) * totalPax).toLocaleString()}`
                                            : "—"}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    {priceError && !hasValidPrice && (
                        <p className="inline-error">
                            ⚠️ Custom itinerary requires a quoted price before proceeding.
                        </p>
                    )}

                    {enquiry.status === "interested" && !selectedPackage && (
                        <p className="helper-text">
                            Select a package card above to confirm booking.
                        </p>
                    )}
                </section>
            )}



            {/* FINAL PRICE SUMMARY */}
            {["interested", "booked"].includes(enquiry.status) && selectedPackage && pricePerPax && (
                <section className="final-price-section">
                    <h3>
                        {enquiry.status === "booked"
                            ? "Final Price"
                            : "Estimated Final Price"}
                    </h3>

                    <div className="final-price-box">
                        <div className="final-price-amount">
                            ${(pricePerPax * totalPax).toLocaleString()}
                        </div>

                        <div className="final-price-breakdown">
                            ${pricePerPax.toLocaleString()} × {totalPax} pax
                            {enquiry.status === "interested" && (
                                <span className="price-note"> (subject to confirmation)</span>
                            )}
                        </div>
                    </div>
                </section>
            )}





            {/* TRAVELLER INFO */}
            <section>
                <h3>Traveller Info</h3>
                <div className="info-grid">
                    <div>
                        Email: <strong>{enquiry.email}</strong>
                    </div>

                    <div>
                        Phone: <strong>{enquiry.phone}</strong>
                    </div>

                    <div>
                        Pax: <strong>{totalPax}</strong>
                        <div style={{ fontSize: "12px", color: "#64748b", marginTop: 4 }}>
                            {enquiry.adults || 0} Adults, {enquiry.children || 0} Children, {enquiry.infants || 0} Infants
                        </div>
                    </div>
                    <div>
                        Travel Dates:
                        <strong style={{ marginLeft: 6 }}>
                            {formatDate(enquiry.departure_date)} → {formatDate(enquiry.arrival_date)}
                        </strong>
                    </div>
                </div>
            </section>

            {/* MESSAGE */}
            <section>
                <h3>Message</h3>
                <div className="message-box">
                    {enquiry.message || "—"}
                </div>
            </section>

            {/* CLOSED DETAILS */}
            {["closed", "cancelled"].includes(enquiry.status) && (
                <section>
                    <h3>Closed Details</h3>

                    <div className="closed-box">
                        <div>
                            <span className="closed-label">Reason</span>
                            <strong>
                                {{
                                    no_response: "Traveller unresponsive",
                                    price: "Price too high",
                                    date_change: "Dates changed",
                                    booked_elsewhere: "Booked with another agency",
                                    cancelled: "Trip cancelled",
                                    customer_changed_mind: "Customer changed their mind",
                                    customer_cancelled: "Customer cancelled",
                                    payment_failed: "Payment failed",
                                    force_majeure: "Force majeure",
                                    changes_to_trip: "Changes_to_trip"
                                }[enquiry.closed_reason] || enquiry.closed_reason}
                            </strong>
                        </div>

                        {enquiry.closed_note && (
                            <div style={{ marginTop: 12 }}>
                                <span className="closed-label">Internal Note</span>
                                <p>{enquiry.closed_note}</p>
                            </div>
                        )}
                    </div>
                </section>
            )}



            {/* ACTIONS */}
            <div className="page-footer">

                {enquiry.status === "booked" && (
                    <>
                        {enquiry.payment_status === "unpaid" && (
                            <>
                                {/* Cancel booking */}
                                <button
                                    className="btn-secondary"
                                    onClick={() => {
                                        setError(null);
                                        setShowCloseModal(true);
                                    }}
                                >
                                    Cancel Booking
                                </button>
                            </>
                        )}

                        {/* IF trip exists → View Trip */}
                        {enquiry.trip_id ? (
                            <button
                                className="btn-primary"
                                onClick={() => navigate(`/trip/plan/${enquiry.trip_id}`)}
                            >
                                View Trip
                            </button>
                        ) : (
                            /* IF trip does NOT exist → Create Trip */
                            <button
                                className="btn-primary"
                                onClick={createTrip}
                                disabled={creating}
                            >
                                Create Trip
                            </button>
                        )}
                    </>
                )}


                {["closed", "cancelled"].includes(enquiry.status) && (
                    <div className="status-inline">
                        <span className="status-inline-text">
                            This enquiry has been {enquiry.status}.
                            You may undo the last action if this was a mistake.
                        </span>

                        <button
                            className="btn-undo"
                            onClick={handleUndo}
                        >
                            Undo
                        </button>
                    </div>
                )}



                {enquiry.status === "new" && (
                    <button className="btn-primary" onClick={() => updateStatus("contacted")}>
                        Mark as Contacted
                    </button>
                )}


                {enquiry.status === "contacted" && (
                    <>
                        <button
                            className="btn-primary"
                            onClick={() => {
                                if (!hasValidPrice) {
                                    setPriceError(true);
                                    setError("Pricing required: please enter a quoted price before proceeding.");
                                    return;
                                }

                                setPriceError(false);
                                setError(null);
                                updateStatus("interested");
                            }}
                        >
                            Customer Interested
                        </button>


                        <button
                            className="btn-secondary"
                            onClick={() => {
                                setError(null);
                                setShowCloseModal(true);
                            }}
                        >
                            Close Enquiry
                        </button>
                    </>
                )}



                {enquiry.status === "interested" && (
                    <>
                        <button
                            className="btn-primary"
                            disabled={!selectedPackage || !pricePerPax}
                            onClick={checkAffiliate}
                        >
                            Confirm Booking
                        </button>

                        <button
                            className="btn-secondary"
                            onClick={handleUndo}
                        >
                            Undo (Back to Contacted)
                        </button>


                        <button
                            className="btn-secondary"
                            onClick={() => {
                                setError(null);
                                setShowCloseModal(true);
                            }}
                        >
                            Close Enquiry
                        </button>
                    </>
                )}

            </div>

            {showCloseModal && (
                <div
                    className="modal-backdrop"
                    onClick={() => {
                        setShowCloseModal(false);
                        setCloseReason("");
                        setCloseNote("");
                        setError(null);
                    }}
                >
                    <div
                        className="modal-card"
                        onClick={(e) => e.stopPropagation()}
                    >

                        <h3>{isBooked ? "Cancel Booking" : "Close Enquiry"}</h3>

                        <label className="modal-label">Reason *</label>
                        <select
                            value={closeReason}
                            onChange={(e) => setCloseReason(e.target.value)}
                        >
                            <option value="">Select a reason</option>

                            {isBooked ? (
                                <>
                                    <option value="customer_cancelled">Customer cancelled</option>
                                    <option value="payment_failed">Payment failed</option>
                                    <option value="force_majeure">Force majeure</option>
                                    <option value="changes_to_trip">Changes to trip</option>
                                </>
                            ) : (
                                <>
                                    <option value="no_response">Traveller unresponsive</option>
                                    <option value="price">Price too high</option>
                                    <option value="date_change">Dates changed</option>
                                    <option value="booked_elsewhere">Booked with another agency</option>
                                    <option value="customer_changed_mind">Customer changed their mind</option>
                                </>
                            )}
                        </select>


                        <label className="modal-label">Internal note (optional)</label>
                        <textarea
                            placeholder="Any notes for internal reference…"
                            value={closeNote}
                            onChange={(e) => setCloseNote(e.target.value)}
                        />

                        <div className="modal-actions">
                            <button
                                className="btn-secondary"
                                onClick={() => {
                                    setShowCloseModal(false);
                                    setCloseReason("");
                                    setCloseNote("");
                                    setError(null);
                                }}
                            >
                                Cancel
                            </button>

                            <button
                                className="btn-primary"
                                disabled={!closeReason}
                                onClick={async () => {
                                    try {
                                        setError(null);

                                        await axios.patch(
                                            `/enquiries/${id}/status`,
                                            {
                                                status: isBooked ? "cancelled" : "closed",
                                                closed_reason: closeReason,
                                                closed_note: closeNote
                                            }
                                        );

                                        setCloseReason("");
                                        setCloseNote("");
                                        setShowCloseModal(false);
                                        loadEnquiry();
                                    } catch (err) {
                                        setError(err.message);
                                    }
                                }}
                            >
                                Confirm Close
                            </button>
                        </div>

                    </div>
                </div>
            )}

        </div>
    );
}
