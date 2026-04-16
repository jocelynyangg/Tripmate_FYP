import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import "../../styles/enquiryPage.css";
import TravelPackageCard from "../../components/TravelPackageCard";
import PhoneInput from "react-phone-input-2";
import "react-phone-input-2/lib/style.css";
axios.defaults.withCredentials = true;

export default function EnquiryPage() {
    const navigate = useNavigate();

    const [packages, setPackages] = useState([]);
    const [errors, setErrors] = useState({});
    const [referral, setReferral] = useState(null)

    const [form, setForm] = useState({
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
        departureDate: "",
        arrivalDate: "",
        adults: "",
        children: "",
        infants: "",
        message: ""
    });

    const today = new Date().toISOString().split("T")[0];

    /* =====================
       VALIDATION HELPERS
    ===================== */
    const isValidEmail = email =>
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

    const isValidPhone = phone =>
        phone && phone.replace(/\D/g, "").length >= 8;

    const validateForm = () => {
        const newErrors = {};

        if (!form.firstName) newErrors.firstName = "First name is required";
        if (!form.lastName) newErrors.lastName = "Last name is required";

        if (!form.email) {
            newErrors.email = "Email is required";
        } else if (!isValidEmail(form.email)) {
            newErrors.email = "Invalid email format";
        }

        if (!form.phone) {
            newErrors.phone = "Phone number is required";
        } else if (!isValidPhone(form.phone)) {
            newErrors.phone = "Invalid phone number";
        }

        if (!form.departureDate)
            newErrors.departureDate = "Departure date is required";

        if (!form.arrivalDate)
            newErrors.arrivalDate = "Arrival date is required";

        if (
            form.departureDate &&
            form.arrivalDate &&
            new Date(form.arrivalDate) < new Date(form.departureDate)
        ) {
            newErrors.arrivalDate = "Arrival cannot be before departure";
        }

        if (!form.adults)
            newErrors.adults = "Number of adults is required";

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    /* =====================
       LOAD SELECTED PACKAGES
    ===================== */
    useEffect(() => {
        const stored =
            JSON.parse(sessionStorage.getItem("enquiry_packages")) || [];
        setPackages(stored);

        const referralId = sessionStorage.getItem("referral");
        setReferral(referralId);
    }, []);

    /* =====================
       HANDLERS
    ===================== */
    const handleChange = e => {
        const { name, value } = e.target;

        setForm(prev => ({
            ...prev,
            [name]: value
        }));

        // clear error for this field as user edits
        setErrors(prev => {
            if (!prev[name]) return prev;
            const next = { ...prev };
            delete next[name];
            return next;
        });
    };


    const handleSubmit = async () => {
        const isValid = validateForm();
        if (!isValid) {
            console.warn("Validation failed");
            return;
        }

        const payload = {
            traveller: form,
            packages: packages.map(p => ({
                package_id: p.id,
                affiliate_unique_id: p.affiliate_unique_id || referral
            }))
        };
        try {
            await axios.post(
                "/enquiries",
                payload
            );

            sessionStorage.removeItem("enquiry_packages");
            sessionStorage.removeItem("referral");
            setPackages([]);
            setErrors({});

            alert("Enquiry submitted successfully!");
            navigate("/travelpackage");

        } catch (err) {
            console.error("Submit failed:", err.response?.data || err);
            alert(
                err.response?.data?.msg ||
                "Something went wrong. Please try again."
            );
        }
    };


    /* =====================
       EMPTY STATE
    ===================== */
    if (!packages.length) {
        return (
            <div className="enquiry-page">
                <div className="empty-enquiry">
                    <h2>No packages selected</h2>
                    <p>You haven’t added any travel packages to your enquiry yet.</p>

                    <button
                        className="explore-packages-btn"
                        onClick={() => navigate("/travelpackage")}
                    >
                        ← Explore packages
                    </button>
                </div>
            </div>
        );
    }

    /* =====================
       RENDER
    ===================== */
    return (
        <div className="enquiry-page">
            <div className="enquiry-header">
                <button
                    className="back-to-packages-btn"
                    onClick={() => navigate("/travelpackage")}
                >
                    ← View more packages
                </button>

                <h2 className="page-title">Travel Enquiry Confirmation</h2>
            </div>

            <div className="enquiry-layout">
                {/* LEFT — FORM */}
                <div className="enquiry-form">
                    <h3>Traveller Contact Information</h3>

                    <div className="form-grid">
                        {/* FIRST NAME */}
                        <div className="field">
                            <input
                                name="firstName"
                                placeholder="Given Name / First Name *"
                                value={form.firstName}
                                onChange={handleChange}
                                className={errors.firstName ? "input-error" : ""}
                            />
                            <span className={`error-text ${errors.firstName ? "show" : ""}`}>
                                {errors.firstName || " "}
                            </span>
                        </div>

                        {/* LAST NAME */}
                        <div className="field">
                            <input
                                name="lastName"
                                placeholder="Surname / Family Name *"
                                value={form.lastName}
                                onChange={handleChange}
                                className={errors.lastName ? "input-error" : ""}
                            />
                            <span className={`error-text ${errors.lastName ? "show" : ""}`}>
                                {errors.lastName || " "}
                            </span>
                        </div>

                        {/* EMAIL */}
                        <div className="field">
                            <input
                                name="email"
                                type="email"
                                placeholder="Email Address *"
                                value={form.email}
                                onChange={handleChange}
                                className={errors.email ? "input-error" : ""}
                            />
                            <span className={`error-text ${errors.email ? "show" : ""}`}>
                                {errors.email || " "}
                            </span>
                        </div>

                        {/* PHONE */}
                        <div className="field phone-input-wrapper">
                            <PhoneInput
                                country="sg"
                                value={form.phone}
                                onChange={phone => {
                                    setForm(prev => ({ ...prev, phone: `+${phone}` }));
                                    setErrors(prev => {
                                        if (!prev.phone) return prev;
                                        const next = { ...prev };
                                        delete next.phone;
                                        return next;
                                    });
                                }}
                                enableSearch
                                placeholder="Phone number *"
                                inputClass={
                                    errors.phone ? "phone-input input-error" : "phone-input"
                                }
                            />
                            <span className={`error-text ${errors.phone ? "show" : ""}`}>
                                {errors.phone || " "}
                            </span>
                        </div>

                        {/* DEPARTURE DATE */}
                        <div className="field">
                            <label className="field-label">Departure date *</label>
                            <input
                                type="date"
                                name="departureDate"
                                value={form.departureDate}
                                min={today}
                                onChange={handleChange}
                                className={errors.departureDate ? "input-error" : ""}
                            />
                            <span className={`error-text ${errors.departureDate ? "show" : ""}`}>
                                {errors.departureDate || " "}
                            </span>
                        </div>

                        {/* ARRIVAL DATE */}
                        <div className="field">
                            <label className="field-label">Arrival date *</label>
                            <input
                                type="date"
                                name="arrivalDate"
                                value={form.arrivalDate}
                                min={form.departureDate || today}
                                onChange={handleChange}
                                className={errors.arrivalDate ? "input-error" : ""}
                            />
                            <span className={`error-text ${errors.arrivalDate ? "show" : ""}`}>
                                {errors.arrivalDate || " "}
                            </span>
                        </div>

                        {/* ADULTS */}
                        <div className="field">
                            <select
                                name="adults"
                                value={form.adults}
                                onChange={handleChange}
                                className={errors.adults ? "input-error" : ""}
                            >
                                <option value="">No. of Adults *</option>
                                {[1, 2, 3, 4, 5].map(n => (
                                    <option key={n} value={n}>{n}</option>
                                ))}
                            </select>
                            <span className={`error-text ${errors.adults ? "show" : ""}`}>
                                {errors.adults || " "}
                            </span>
                        </div>

                        {/* CHILDREN */}
                        <div className="field">
                            <select name="children" onChange={handleChange}>
                                <option value="">No. of Child</option>
                                {[0, 1, 2, 3, 4].map(n => (
                                    <option key={n} value={n}>{n}</option>
                                ))}
                            </select>
                            <span className="error-text"> </span>
                        </div>

                        {/* INFANTS */}
                        <div className="field">
                            <select name="infants" onChange={handleChange}>
                                <option value="">No. of Infant</option>
                                {[0, 1, 2].map(n => (
                                    <option key={n} value={n}>{n}</option>
                                ))}
                            </select>
                            <span className="error-text"> </span>
                        </div>

                        {/* MESSAGE */}
                        <div className="field" style={{ gridColumn: "span 2" }}>
                            <textarea
                                name="message"
                                placeholder="Provide details..."
                                rows={4}
                                onChange={handleChange}
                            />
                            <span className="error-text"> </span>
                        </div>
                    </div>

                </div>

                {/* RIGHT — SUMMARY */}
                <div className="trip-summary">
                    <h4>Trip Summary</h4>

                    <div className="summary-item">
                        <strong>Number of Enquiries:</strong> {packages.length}
                    </div>

                    <div className="summary-list">
                        {packages.map(pkg => (
                            <div key={pkg.id} className="summary-card detailed">
                                <img
                                    className="summary-thumb"
                                    src={pkg.cover_url}
                                    alt={pkg.name}
                                />

                                <div className="summary-card-text">
                                    <p className="summary-name">{pkg.name}</p>
                                    {pkg.destination && (
                                        <p className="summary-destination">{pkg.destination}</p>
                                    )}
                                    <p className="summary-meta">
                                        {pkg.days}D {pkg.days - 1}N
                                    </p>
                                    {pkg.style && (
                                        <span className="summary-style">{pkg.style}</span>
                                    )}
                                </div>

                                <button
                                    className="summary-remove-btn"
                                    onClick={() => {
                                        const updated = packages.filter(p => p.id !== pkg.id);
                                        setPackages(updated);
                                        sessionStorage.setItem(
                                            "enquiry_packages",
                                            JSON.stringify(updated)
                                        );
                                    }}
                                >
                                    ✕
                                </button>
                            </div>
                        ))}
                    </div>

                    <button className="submit-btn" onClick={handleSubmit}>
                        Send an enquiry
                    </button>
                </div>
            </div>

            {/* SELECTED PACKAGES */}
            <div className="selected-packages">
                {packages.map(pkg => (
                    <TravelPackageCard key={pkg.id} pkg={pkg} showStatus isAffiliate={pkg.affiliate_unique_id} />
                ))}
            </div>
        </div>
    );
}
