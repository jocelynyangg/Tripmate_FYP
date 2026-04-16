import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import "../styles/packageViewPage.css";
import MediaCarousel from "../components/MediaCarousel";
import { HiLocationMarker } from "react-icons/hi";
import CustomDialog from "../components/custom-dialog";
import LoginModal from "../components/login-modal";
import { buildCloudinaryUrl, getCloudinaryImage, getCloudinaryImageList } from "../common/utils";
axios.defaults.withCredentials = true;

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


export default function PackageViewPage() {
    const { id, unique_id } = useParams();
    const navigate = useNavigate();
    const [packageId, setPackageId] = useState(id);

    const handleBack = () => {
        if (isAgency) {
            navigate("/agency/packages");
        } else {
            navigate("/travelpackage");
        }
    };

    const [pkg, setPkg] = useState(null);
    const [activeTab, setActiveTab] = useState("details");
    const user = JSON.parse(sessionStorage.getItem("user"));
    const isAgency = user?.group_id === 2 || user?.role === "agency";
    const [openDays, setOpenDays] = useState([]);
    const [openTnc, setOpenTnc] = useState([]);
    const [openLogin, setOpenLogin] = useState(false);



    useEffect(() => {
        if (pkg?.itinerary) {
            setOpenDays([]);
        }
    }, [pkg]);


    async function loadReferredPackage(referral) {
        const unique_id = referral;
        const endpoint = `/api/affiliate/get-package/${unique_id}`;

        try {
            const res = await axios.get(endpoint);
            setPackageId(Number(res.data.package_id));
        } catch (err) {
            console.error("Package not available", err);
            setPkg(false);
        }
    }

    useEffect(() => {
        const referral = unique_id || sessionStorage.getItem("referral");
        if (referral) {
            if (unique_id) {
                sessionStorage.setItem("referral", unique_id);
            }

            if (referral) {
                loadReferredPackage(referral);
            }
        }
    }, [packageId])

    useEffect(() => {
        if (!id && !packageId) return;

        async function loadPackage() {
            var endpoint = null;
            if (isAgency) {
                endpoint = `/packages/${id}`;
            } else if (id) {
                endpoint = `/public/packages/${id}`;
            } else {
                endpoint = `/public/packages/${packageId}`;
            }

            if (endpoint) {
                try {
                    const res = await axios.get(endpoint);
                    const data = res.data;
                    const formattedData = {
                        ...data,
                        agency: {
                            ...data.agency,
                            avatar_url: data.agency?.avatar_url
                                ? buildCloudinaryUrl(data.agency.avatar_url, "image")
                                : null
                        }
                    };
                    setPkg(formattedData);
                } catch (err) {
                    console.error("Package not available", err);
                    setPkg(false);
                }
            }
        }

        loadPackage();

    }, [id, packageId, isAgency]);


    if (pkg === false) return <p>Package not available</p>;
    if (!pkg) return <p>Loading...</p>;

    const isListed = pkg.status === "listed";
    // const isUnlisted = pkg.status === "unlisted";

    const enquiryPackages =
        JSON.parse(sessionStorage.getItem("enquiry_packages")) || [];

    const alreadyInEnquiry = enquiryPackages.some(
        p => p.id === pkg.id
    );


    const toggleDay = (index) => {
        setOpenDays(prev =>
            prev.includes(index)
                ? prev.filter(i => i !== index)
                : [...prev, index]
        );
    };

    // const allDaysOpen =
    //     pkg?.itinerary &&
    //     openDays.length === pkg.itinerary.length;

    // const toggleAllDays = () => {
    //     if (!pkg?.itinerary) return;

    //     if (allDaysOpen) {
    //         // collapse all
    //         setOpenDays([]);
    //     } else {
    //         // expand all
    //         setOpenDays(pkg.itinerary.map((_, index) => index));
    //     }
    // };

    const handleClickEnquiry = async () => {
        const authenticated = await sessionStorage.getItem("authenticated");
        if (!authenticated) {
            setOpenLogin(true);
            return;
        }

        const existing =
            JSON.parse(sessionStorage.getItem("enquiry_packages")) || [];

        const alreadyExists = existing.some(p => p.id === pkg.id);
        if (alreadyExists) {
            navigate("/enquiry");
            return;
        }

        const normalizedPkg = {
            id: pkg.id,
            name: pkg.name,
            cover_url: pkg.cover_url,
            destination: pkg.destination,
            days: pkg.days,
            style: pkg.style,
            agency: pkg.agency || null,
            price: pkg.price ? Number(pkg.price) : null,
            pricing_note: pkg.pricing_note || null,
            affiliate_unique_id: pkg.affiliate_unique_id || null
        };

        sessionStorage.setItem(
            "enquiry_packages",
            JSON.stringify([...existing, normalizedPkg])
        );

        navigate("/enquiry");
    }

    return (
        <div className="package-view-page">
            <CustomDialog
                maxWidth="xs"
                open={openLogin}
                onClose={() => setOpenLogin(false)}
                closeIcon={true}
            >
                <div className="login">
                    <LoginModal defaultMode="login" type="enquiry" onSuccess={handleClickEnquiry} />
                </div>
            </CustomDialog>

            <div className="page-breadcrumb">
                <button className="back-link" onClick={handleBack}>
                    ← Back to Travel packages
                </button>
            </div>

            {/* OVERVIEW */}
            <section className="overview-section">
                <div className="overview-image">
                    <img src={pkg.cover_url} alt={pkg.name} />
                </div>

                <div className="package-info-card">
                    {/* STATUS PILL */}
                    {isAgency && (
                        <span className={`status-pill ${pkg.status}`}>
                            {pkg.status.toUpperCase()}
                        </span>
                    )}

                    <h1 className="package-title">{pkg.name}</h1>

                    <div className="meta-row">
                        <span className="style-label">{pkg.style}</span>
                        <span className="location">
                            <HiLocationMarker />
                            {pkg.destination}
                        </span>
                    </div>

                    <p className="duration">
                        {pkg.days} days / {pkg.days - 1} nights
                    </p>

                    <div className="price-row">
                        <span className="price-amount">
                            {getPriceDisplay(pkg).replace(" per pax", "")}
                        </span>
                        {getPriceDisplay(pkg).includes("per pax") && (
                            <span className="per-pax">per pax</span>
                        )}
                    </div>



                    {/* ACTION BUTTON */}
                    {isAgency ? (
                        isListed && (
                            <button
                                className="affiliate-btn justify-content-center"
                                onClick={() => { navigate(`/affiliate/generate/${pkg.id}`) }}
                            >
                                🔗 Generate Affiliate Link
                            </button>
                        )
                    ) : (
                        <button className="primary-button" onClick={handleClickEnquiry}>
                            {alreadyInEnquiry ? "View Enquiry" : "Add to Enquiry"}
                        </button>
                    )}
                </div>
            </section>

            {/* TABS */}
            <section className="tabs-section">
                <button
                    className={activeTab === "details" ? "tab active" : "tab"}
                    onClick={() => setActiveTab("details")}
                >
                    Tour Details
                </button>

                <button
                    className={activeTab === "itinerary" ? "tab active" : "tab"}
                    onClick={() => setActiveTab("itinerary")}
                >
                    Itinerary
                </button>

                <button
                    className={activeTab === "tnc" ? "tab active" : "tab"}
                    onClick={() => setActiveTab("tnc")}
                >
                    Terms & Conditions
                </button>
            </section>

            {/* CONTENT */}
            <section className="tab-content">
                {activeTab === "details" && (
                    <div className="tour-details-section">
                        <h2>Tour Details</h2>

                        <div className="tour-details-layout">
                            <div className="tour-details-text">
                                <p>{pkg.tour_description?.description}</p>
                            </div>

                            <div className="tour-details-carousel">
                                <MediaCarousel media={pkg.media} />
                            </div>
                        </div>
                    </div>
                )}



                {activeTab === "itinerary" && (
                    <div className="accordion-section">
                        <div className="accordion-header">
                            <h2>Itinerary</h2>

                            <button
                                className="toggle-all-btn"
                                onClick={() => {
                                    if (openDays.length === pkg.itinerary.length) {
                                        setOpenDays([]);
                                    } else {
                                        setOpenDays(pkg.itinerary.map((_, i) => i));
                                    }
                                }}
                            >
                                {openDays.length === pkg.itinerary.length
                                    ? "Collapse all"
                                    : "Expand all"}
                            </button>
                        </div>

                        <div className="accordion-list">
                            {pkg.itinerary.map((day, index) => {
                                const isOpen = openDays.includes(index);

                                return (
                                    <div className={`accordion-card ${isOpen ? "open" : ""}`} key={index}>
                                        <button
                                            className="accordion-card-header"
                                            onClick={() => toggleDay(index)}
                                        >
                                            <span>Day {day.day}: {day.title}</span>
                                            <span className="accordion-icon">{isOpen ? "−" : "+"}</span>
                                        </button>

                                        {isOpen && (
                                            <div className="accordion-content">
                                                <div className="itinerary-grid">
                                                    <div>
                                                        {day.subheading && <p className="subheading">{day.subheading}</p>}
                                                        <p>{day.description}</p>
                                                    </div>

                                                    {day.media?.length > 0 && (
                                                        <MediaCarousel media={day.media} />
                                                    )}

                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}


                {activeTab === "tnc" && (
                    <div className="tnc-wrapper">
                        <div className="accordion-header">
                            <h2>Terms & Conditions</h2>

                            <button
                                className="toggle-all-btn"
                                onClick={() => {
                                    if (openTnc.length === pkg.terms_content.sections.length) {
                                        setOpenTnc([]);
                                    } else {
                                        setOpenTnc(pkg.terms_content.sections.map((_, i) => i));
                                    }
                                }}
                            >
                                {openTnc.length === pkg.terms_content.sections.length
                                    ? "Collapse all"
                                    : "Expand all"}
                            </button>
                        </div>


                        <div className="tnc-list">
                            {pkg.terms_content?.sections?.map((section, index) => {
                                const isOpen = openTnc.includes(index);

                                return (
                                    <div
                                        key={section.id}
                                        className={`tnc-card ${isOpen ? "open" : ""}`}
                                    >
                                        <button
                                            className="tnc-card-header"
                                            onClick={() => {
                                                setOpenTnc(prev =>
                                                    prev.includes(index)
                                                        ? prev.filter(i => i !== index)
                                                        : [...prev, index]
                                                );
                                            }}
                                        >
                                            <div className="tnc-header-left">
                                                <span className="tnc-index">{index + 1}</span>
                                                <h4>{section.title}</h4>
                                            </div>

                                            <span className="tnc-chevron">
                                                {isOpen ? "−" : "+"}
                                            </span>
                                        </button>

                                        {isOpen && (
                                            <div className="tnc-content">
                                                <p>{section.text}</p>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}




            </section>
        </div>
    );
}
