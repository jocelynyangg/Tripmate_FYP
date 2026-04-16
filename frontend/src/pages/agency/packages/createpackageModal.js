import { useState, useEffect, useRef } from "react";
import axios from "axios";
import "../../../styles/createPackageModal.css";
import MediaCarousel from "../../../components/MediaCarousel";
import { getNames } from "country-list";
import {
    DndContext,
    closestCenter
} from "@dnd-kit/core";
import {
    SortableContext,
    rectSortingStrategy,
    useSortable,
    arrayMove
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
axios.defaults.withCredentials = true;


function validatePrice(price) {
    const numericPrice = Number(price);

    if (!price || isNaN(numericPrice) || numericPrice <= 0) {
        return null;
    }

    return numericPrice;
}

const PRICE_REQUIRED_STYLES = [
    "Group Tours",
    "Free & Easy",
    "Private Tours"
];

function isPriceRequired(style) {
    return PRICE_REQUIRED_STYLES.includes(style);
}

export default function CreatePackageModal({ onClose, initialData }) {
    const [activeTab, setActiveTab] = useState("overview");
    const [coverImage, setCoverImage] = useState(null);
    const [coverUrl, setCoverUrl] = useState(null);
    const [coverRemoved, setCoverRemoved] = useState(false);
    const [mediaItems, setMediaItems] = useState([]);
    const [packageId, setPackageId] = useState(initialData?.id || null);
    const [packageTerms, setPackageTerms] = useState([]);
    const [itinerary, setItinerary] = useState([]);

    const [name, setName] = useState("");
    const [style, setStyle] = useState("Group Tours");
    const [destination, setDestination] = useState("");
    const [price, setPrice] = useState("");
    const [pricingNote, setPricingNote] = useState("");
    const [days, setDays] = useState(2);
    const [subheading, setSubheading] = useState("");
    const [description, setDescription] = useState("");
    const countries = getNames();
    const [query, setQuery] = useState("");
    const [showList, setShowList] = useState(false);
    const dropdownRef = useRef(null);
    const [coverPreview, setCoverPreview] = useState(null);
    const [publishAttempted, setPublishAttempted] = useState(false);
    const [publishError, setPublishError] = useState("");
    const [submitState, setSubmitState] = useState("idle");
    // idle | saving | publishing-unlisted | publishing-public | unlisting
    const isTourMediaInvalid = mediaItems.length === 0;

    const isLocked = submitState !== "idle";
    // const [successMessage, setSuccessMessage] = useState("");

    const headerTitle = !packageId
        ? "Add Package"
        : initialData?.status === "draft"
            ? "Edit Draft Package"
            : initialData?.status === "unlisted"
                ? "Edit Unlisted Package"
                : "Edit Public Package";

    const isOverviewInvalid =
        !name ||
        !destination ||
        !coverPreview ||
        (isPriceRequired(style) && (!price || Number(price) <= 0)) ||
        (!isPriceRequired(style) && !pricingNote?.trim());

    const invalidSections = [
        isOverviewInvalid && "Overview",
        (!subheading || !description) && "Tour Details",
        isTourMediaInvalid && "Tour Details Media",
        itinerary.some(d => !d.title || !d.description) && "Itinerary"
    ].filter(Boolean);

    useEffect(() => {
        if (publishAttempted && invalidSections.length === 0) {
            setPublishError("");
        }
    }, [invalidSections, publishAttempted]);



    function goToFirstInvalidTab() {
        if (isOverviewInvalid) {
            setActiveTab("overview");
            return;
        }

        if (!subheading || !description || isTourMediaInvalid) {
            setActiveTab("details");
            return;
        }

        if (itinerary.some(d => !d.title || !d.description)) {
            setActiveTab("itinerary");
            return;
        }
    }






    useEffect(() => {
        // If user uploads a new cover (File)
        if (coverImage) {
            const previewUrl = URL.createObjectURL(coverImage);
            setCoverPreview(previewUrl);
            return () => URL.revokeObjectURL(previewUrl);
        }

        // If editing a draft with existing cover URL
        if (coverUrl) {
            setCoverPreview(coverUrl);
        }
    }, [coverImage, coverUrl]);

    useEffect(() => {
        function handleClickOutside(e) {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setShowList(false);
            }
        }

        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    useEffect(() => {
        if (!initialData) return;

        setName(initialData.name || "");
        setStyle(initialData.style || "Group Tours");
        setDestination(initialData.destination || "");
        setQuery(initialData.destination || "");
        setPrice(initialData.price || "");
        setPricingNote(initialData.pricing_note || "");
        setDays(initialData.days || 2);

        setCoverUrl(initialData.cover_url || null);

        if (initialData.media) {
            setMediaItems(
                initialData.media.map(m => ({
                    id: crypto.randomUUID(),
                    type: m.type,
                    url: m.url,
                    isNew: false
                }))
            );
        }

        if (initialData.tour_description) {
            setSubheading(initialData.tour_description.subheading || "");
            setDescription(initialData.tour_description.description || "");
        }

        if (initialData.terms_content?.sections) {
            setPackageTerms(initialData.terms_content.sections);
        }
        if (initialData.itinerary && initialData.itinerary.length > 0) {
            setItinerary(
                initialData.itinerary.map(day => ({
                    ...day,

                    id: crypto.randomUUID(),
                    collapsed: false,

                    media: (day.media || []).map(m => ({
                        ...m,
                        isNew: false
                    }))
                }))
            );
        }


    }, [initialData]);

    useEffect(() => {
        // only auto-adjust pricing for NEW packages
        if (packageId) return;

        if (isPriceRequired(style)) {
            // numeric pricing mode
            setPricingNote("");
        } else {
            // text pricing mode
            setPrice("");
            setPricingNote("To be discussed");
        }
    }, [style, packageId]);


    useEffect(() => {
        if (itinerary.length > 0 && days < itinerary.length) {
            setDays(itinerary.length);
        }
    }, [itinerary]);


    useEffect(() => {
        setItinerary(prev => {
            const updated = [...prev];

            for (let i = 0; i < days; i++) {
                if (!updated[i]) {
                    updated.push({
                        id: crypto.randomUUID(),
                        day: i + 1,
                        title: `Day ${i + 1}`,
                        subheading: "",
                        description: "",
                        media: []
                    });
                }
            }

            return updated.slice(0, days);
            // for (let i = 0; i < days; i++) {
            //     const dayNumber = i + 1;
            //     if (!updated.some(item => item.day === dayNumber)) {
            //         updated.push({
            //             id: crypto.randomUUID(),
            //             day: dayNumber,
            //             title: `Day ${dayNumber}`,
            //             subheading: "",
            //             description: "",
            //             media: []
            //         });
            //     }

            //     return updated.sort((a, b) => a.day - b.day);
            // .sort((a, b) => a.day - b.day);
            // if (!updated[i]) {
            //     updated.push({
            //         id: crypto.randomUUID(),
            //         day: i + 1,
            //         title: `Day ${i + 1}`,
            //         subheading: "",
            //         description: "",
            //         media: []
            //     });
            // }
            // return updated.slice(0, days);
        });
    }, [days]);



    useEffect(() => {
        async function loadAgencyDefaultTerms() {
            try {
                const res = await axios.get(
                    "/agency/terms"
                );

                if (res.data?.sections) {
                    setPackageTerms(res.data.sections);
                }
            } catch (err) {
                console.error("Failed to load agency default terms", err);
            }
        }

        if (!initialData) {
            loadAgencyDefaultTerms();
        }
    }, [initialData]);


    async function saveDraft() {
        if (!name || !coverPreview) {
            setPublishAttempted(true);
            setPublishError("Please complete the required fields before saving.");
            setActiveTab("overview");
            return null;
        }


        setSubmitState("saving");

        try {
            const formData = new FormData();

            if (coverRemoved) {
                formData.append("cover_removed", "true");
            }


            formData.append(
                "tour_description",
                JSON.stringify({ subheading, description })
            );

            formData.append("itinerary", JSON.stringify(itinerary));

            itinerary.forEach((day, dayIndex) => {
                day.media.forEach((item, mediaIndex) => {
                    if (item.isNew && item.file) {
                        formData.append(
                            `itineraryMedia[${dayIndex}][${mediaIndex}]`,
                            item.file
                        );
                    }
                });
            });

            formData.append("name", name);
            formData.append("style", style);
            formData.append("destination", destination);

            if (!isPriceRequired(style)) {
                formData.append("pricing_note", pricingNote || "");
            }

            if (isPriceRequired(style) && price) {
                const numericPrice = validatePrice(price);
                if (!numericPrice) return null;
                formData.append("price", numericPrice);
            }

            formData.append("days", days);
            formData.append(
                "terms_content",
                JSON.stringify({ sections: packageTerms })
            );

            if (packageId) {
                formData.append("id", packageId);
            }

            const existingMedia = mediaItems
                .filter(item => !item.isNew)
                .map(item => ({ type: item.type, url: item.url }));

            formData.append("existingMedia", JSON.stringify(existingMedia));

            mediaItems
                .filter(item => item.isNew)
                .forEach(item => formData.append("media", item.file));

            if (coverImage) {
                formData.append("cover", coverImage);
            }

            const res = await axios.post(
                "/package/draft",
                formData
            );


            const data = res.data;

            setPackageId(data.package.id);

            return data.package.id;
        } finally {
            setSubmitState("idle");
        }
    }



    // DRAFT → UNLISTED
    async function publishToUnlisted() {
        setPublishAttempted(true);

        if (
            isOverviewInvalid ||
            !subheading ||
            !description ||
            isTourMediaInvalid ||
            itinerary.some(d => !d.title || !d.description)
        ) {
            goToFirstInvalidTab();
            setPublishError(
                `Please complete the following sections: ${invalidSections.join(", ")}`
            );
            return;
        }

        setSubmitState("publishing-unlisted");

        try {
            const id = await saveDraft();
            if (!id) return;

            await axios.post(
                `/package/publish/${id}`
            );

            onClose();
        } catch (err) {
            console.error("Publish error:", err.response?.data);

            setPublishError(
                err.response?.data?.msg ||
                "Backend rejected the package. Please check all required fields."
            );
        } finally {
            setSubmitState("idle");
        }
    }


    // UNLISTED → LISTED (PUBLIC)
    async function publishPublic() {
        setSubmitState("publishing-public");

        try {
            await axios.patch(
                `/package/${packageId}/visibility`,
                { status: "listed" }
            );

            onClose();
        } catch (err) {
            alert("Publish failed");
        } finally {
            setSubmitState("idle");
        }
    }

    // LISTED → UNLISTED
    async function unlistPackage() {
        setSubmitState("unlisting");

        try {
            await axios.patch(
                `/package/${packageId}/visibility`,
                { status: "unlisted" }
            );
            onClose();
        } finally {
            setSubmitState("idle");
        }
    }

    return (
        <div className="modal-backdrop">
            <div
                className={`modal-container ${activeTab === "details" || activeTab === "itinerary"
                    ? "modal-editor"
                    : "modal-standard"
                    }`}
                aria-busy={isLocked}
            >

                {/* Header */}
                <div className="modal-header">
                    <h3>{headerTitle}</h3>
                    <button className="small-button" onClick={onClose} disabled={isLocked}> ✕ </button>
                </div>

                {/* Tabs */}
                <div className="tab-nav">

                    <div
                        className={`nav-item ${activeTab === "overview" ? "active" : ""
                            } ${publishAttempted && isOverviewInvalid ? "tab-error" : ""
                            }`}
                        onClick={() => {
                            setActiveTab("overview");
                            setPublishError("");
                        }}
                    >
                        Overview
                    </div>



                    <div
                        className={`nav-item ${activeTab === "details" ? "active" : ""
                            } ${publishAttempted && (!subheading || !description || isTourMediaInvalid)
                                ? "tab-error"
                                : ""
                            }`}
                        onClick={() => {
                            setActiveTab("details");
                            setPublishError("");
                        }}
                    >

                        Tour Details
                    </div>
                    <div
                        className={`nav-item ${activeTab === "itinerary" ? "active" : ""
                            } ${publishAttempted &&
                                itinerary.some(d => !d.title || !d.description)
                                ? "tab-error"
                                : ""
                            }`}
                        onClick={() => {
                            setActiveTab("itinerary");
                            setPublishError("");
                        }}
                    >

                        Itinerary
                    </div>
                    <div
                        className={`nav-item ${activeTab === "tnc" ? "active" : ""}`}
                        onClick={() => {
                            setActiveTab("tnc");
                            setPublishError("");
                        }}
                    >
                        Terms & Conditions
                    </div>
                </div>

                {/* Content */}
                <div className="modal-content">
                    {activeTab === "overview" && (
                        <div className="tour-details-top">
                            {/* Cover upload */}
                            <input
                                type="file"
                                accept="image/*"
                                hidden
                                id="coverUpload"
                                onChange={(e) => {
                                    const file = e.target.files[0];
                                    if (!file) return;
                                    setCoverImage(file);
                                    setCoverRemoved(false);
                                }}
                            />

                            <div className="cover-wrapper">
                                <div
                                    className={`cover-placeholder ${publishAttempted && !coverPreview ? "error" : ""}`}
                                    onClick={() =>
                                        document.getElementById("coverUpload").click()
                                    }
                                >
                                    {publishAttempted && !coverPreview && (
                                        <span className="error-text">Cover image is required</span>
                                    )}

                                    {coverPreview ? (
                                        <img src={coverPreview} alt="Cover" />
                                    ) : (
                                        <>
                                            <span>📷</span>
                                            <p>
                                                Add Package Cover
                                                <span className="required">*</span>
                                            </p>
                                        </>
                                    )}
                                </div>

                                {coverPreview && (
                                    <button
                                        className="remove-cover"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setCoverImage(null);
                                            setCoverPreview(null);
                                            setCoverUrl(null);
                                            setCoverRemoved(true);
                                        }}
                                    >
                                        ✕
                                    </button>
                                )}
                            </div>

                            {/* Info */}
                            <div className="info-card">
                                <div className={`form-group ${publishAttempted && !name ? "error" : ""}`}>
                                    <label>Tour Name</label>
                                    <input
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        placeholder="Enter tour name"
                                    />
                                    {publishAttempted && !name && (
                                        <span className="error-text">Tour name is required</span>
                                    )}
                                </div>

                                <div className="form-group">
                                    <label>Travel Style</label>
                                    <select
                                        value={style}
                                        onChange={(e) => setStyle(e.target.value)}
                                    >
                                        <option>Group Tours</option>
                                        <option>Free & Easy</option>
                                        <option>Private Tours</option>
                                        <option>Custom Itinerary</option>
                                    </select>
                                </div>

                                <div className={`form-group ${publishAttempted && !destination ? "error" : ""}`} ref={dropdownRef}>
                                    <label>Destination</label>

                                    <input
                                        placeholder="Search country"
                                        value={query}
                                        onChange={(e) => {
                                            const value = e.target.value;
                                            setQuery(value);
                                            setDestination("");
                                            setShowList(true);
                                        }}
                                        onFocus={() => {
                                            if (!query) setShowList(true);
                                        }}
                                    />
                                    {publishAttempted && !destination && (
                                        <span className="error-text">Destination is required</span>
                                    )}

                                    {showList && (
                                        <div className="destination-dropdown">
                                            {countries
                                                .filter(c =>
                                                    c.toLowerCase().includes(query.toLowerCase())
                                                )
                                                .slice(0, 8)
                                                .map(c => (
                                                    <div
                                                        key={c}
                                                        className="destination-option"
                                                        onClick={() => {
                                                            setDestination(c);
                                                            setQuery(c);
                                                            setShowList(false);
                                                            setPublishError("");
                                                        }}
                                                    >
                                                        {c}
                                                    </div>
                                                ))}
                                        </div>
                                    )}
                                </div>

                                {/* PRICING */}
                                {isPriceRequired(style) ? (
                                    <div
                                        className={`form-group ${publishAttempted && (!price || Number(price) <= 0)
                                            ? "error"
                                            : ""
                                            }`}
                                    >
                                        <label>Pricing per Person</label>
                                        <div className="price-input">
                                            <span className="currency">$</span>
                                            <input
                                                type="text"
                                                inputMode="decimal"
                                                placeholder="0.00"
                                                value={price}
                                                onChange={(e) => {
                                                    const value = e.target.value;
                                                    if (/^\d*\.?\d*$/.test(value)) {
                                                        setPrice(value);
                                                    }
                                                }}
                                            />
                                            {publishAttempted && (!price || Number(price) <= 0) && (
                                                <span className="error-text">Valid price is required</span>
                                            )}

                                        </div>
                                    </div>
                                ) : (
                                    <div
                                        className={`form-group ${publishAttempted && !pricingNote.trim()
                                            ? "error"
                                            : ""
                                            }`}
                                    >
                                        <label>Pricing</label>

                                        <input
                                            type="text"
                                            list="pricing-suggestions"
                                            placeholder="Type or choose pricing note"
                                            value={pricingNote}
                                            onChange={(e) => setPricingNote(e.target.value)}
                                        />

                                        {publishAttempted && !pricingNote.trim() && (
                                            <span className="error-text">Pricing note is required</span>
                                        )}

                                        <datalist id="pricing-suggestions">
                                            <option value="To be discussed" />
                                            <option value="Custom quotation" />
                                            <option value="From $XXX (final quote varies)" />
                                            <option value="From $2,500 (hotel dependent)" />
                                        </datalist>

                                        <small className="helper-text">
                                            You can type freely or select a suggestion
                                        </small>
                                    </div>
                                )}
                                <div className="form-group full">
                                    <label>Duration</label>
                                    <div className="duration-row">
                                        <select
                                            value={days}
                                            onChange={(e) => setDays(Number(e.target.value))}
                                        >
                                            {Array.from({ length: 30 }, (_, i) => i + 2).map(d => (
                                                <option key={d} value={d}>{d} Days</option>
                                            ))}
                                        </select>
                                        <input value={`${days - 1} Nights`} disabled />
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                    {activeTab === "details" && (
                        <TourDetails
                            mediaItems={mediaItems}
                            setMediaItems={setMediaItems}
                            subheading={subheading}
                            setSubheading={setSubheading}
                            description={description}
                            setDescription={setDescription}
                            publishAttempted={publishAttempted}
                        />
                    )}
                    {activeTab === "itinerary" && (
                        <Itinerary
                            itinerary={itinerary}
                            setItinerary={setItinerary}
                            publishAttempted={publishAttempted}
                        />
                    )}

                    {activeTab === "tnc" && (
                        <Terms
                            terms={packageTerms}
                            setTerms={setPackageTerms}
                        />
                    )}


                </div>

                {/* Footer */}
                <div className="modal-footer">
                    {/* LEFT — publish guidance */}
                    <div className="footer-left">
                        {publishError && (
                            <div className="publish-guidance">
                                ⚠️ {publishError}
                            </div>
                        )}
                    </div>

                    {/* RIGHT — action buttons */}
                    <div className="footer-right">
                        {/* NEW PACKAGE (no id yet) */}
                        {!packageId && (
                            <>
                                <button
                                    className="secondary-button"
                                    disabled={!name || isLocked}
                                    onClick={async () => {
                                        const id = await saveDraft();
                                        if (id) onClose();
                                    }}
                                >
                                    {submitState === "saving" ? "Saving…" : "Save Draft"}
                                </button>

                                <button
                                    className="primary-button mt-0"
                                    disabled={isLocked}
                                    onClick={publishToUnlisted}
                                >
                                    {submitState === "publishing-unlisted"
                                        ? "Publishing…"
                                        : "Publish (Unlisted)"}
                                </button>
                            </>
                        )}

                        {/* EXISTING PACKAGE (draft OR published) */}
                        {packageId && (
                            <>
                                {/* Save Changes — always available */}
                                <button
                                    className="secondary-button"
                                    disabled={isLocked}
                                    onClick={saveDraft}
                                >
                                    {submitState === "saving" ? "Saving…" : "Save Changes"}
                                </button>

                                {/* DRAFT → UNLISTED */}
                                {initialData?.status === "draft" && (
                                    <button
                                        className="primary-button mt-0"
                                        disabled={isLocked}
                                        onClick={publishToUnlisted}
                                    >
                                        {submitState === "publishing-unlisted"
                                            ? "Publishing to Unlisted…"
                                            : "Publish (Unlisted)"}
                                    </button>
                                )}

                                {/* UNLISTED → PUBLIC */}
                                {initialData?.status === "unlisted" && (
                                    <button
                                        className="primary-button mt-0"
                                        disabled={isLocked}
                                        onClick={publishPublic}
                                    >
                                        {submitState === "publishing-public"
                                            ? "Publishing to Public…"
                                            : "Publish to Public"}
                                    </button>
                                )}

                                {/* PUBLIC → UNLISTED */}
                                {initialData?.status === "listed" && (
                                    <button
                                        className="secondary-button"
                                        disabled={isLocked}
                                        onClick={unlistPackage}
                                    >
                                        {submitState === "unlisting"
                                            ? "Unlisting…"
                                            : "Unlist Package"}
                                    </button>
                                )}
                            </>
                        )}
                    </div>
                </div>

            </div>
        </div>
    );
}

/*TOUR DETAILS TAB */
function TourDetails({
    mediaItems,
    setMediaItems,
    subheading,
    setSubheading,
    description,
    setDescription,
    publishAttempted
}) {

    // Media
    const [openMedia, setOpenMedia] = useState(false);

    const mediaPreviews = mediaItems.map(item => ({
        id: item.id,
        url: item.isNew ? URL.createObjectURL(item.file) : item.url,
        type: item.type,
        isNew: item.isNew
    }));


    return (
        <div className="tour-details">

            {/* TOP */}


            {/* Bottom */}
            <div className="details-card">

                {/* LEFT */}
                <div className="details-text editable">

                    <h4>Tour Details</h4>

                    {/* Subheading */}
                    <div className={`form-group ${publishAttempted && !subheading ? "error" : ""}`}>
                        <label>Subheading</label>
                        <input
                            type="text"
                            maxLength={80}
                            placeholder="Short intro for this tour"
                            value={subheading}
                            onChange={(e) => setSubheading(e.target.value)}
                        />
                        {publishAttempted && !subheading && (
                            <span className="error-text">Subheading is required</span>
                        )}

                        <div className="char-counter">
                            {subheading.length} / 80
                        </div>
                    </div>

                    {/* Includes */}
                    <div className={`form-group ${publishAttempted && !description ? "error" : ""}`}>
                        <label>Tour Description</label>
                        <textarea
                            rows={6}
                            maxLength={700}
                            placeholder={`Example:
                    • Accommodation as per itinerary
                    • Private transport
                    • Airport transfer
                    • Route planning support`}
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                        />
                        {publishAttempted && !description && (
                            <span className="error-text">Description is required</span>
                        )}

                        <div className={`char-counter ${description.length > 600 ? "warn" : ""}`}>
                            {description.length} / 700
                        </div>
                    </div>

                </div>

                {/* RIGHT */}
                <div className="media-column">
                    <div
                        className={`media-box ${publishAttempted && mediaItems.length === 0 ? "error" : ""
                            }`}
                    >

                        <MediaCarousel
                            media={mediaPreviews}
                            onEdit={() => setOpenMedia(true)}
                        />
                    </div>

                    {publishAttempted && mediaItems.length === 0 && (
                        <span className="error-text">
                            At least one image or video is required
                        </span>
                    )}

                    <button
                        className="edit-media-secondary"
                        onClick={() => setOpenMedia(true)}
                    >
                        ✏️ Edit media
                    </button>
                </div>
            </div>

            {/* upload package images */}
            {openMedia && (
                <MediaUploadModal
                    mediaItems={mediaItems}
                    setMediaItems={setMediaItems}
                    onClose={() => setOpenMedia(false)}
                />
            )}

        </div>
    );
}
/*
function MediaCarousel({ media, onEdit }) {
    const [index, setIndex] = useState(0);
    useEffect(() => {
        setIndex(0);
    }, [media.length]);

    if (!media.length) {
        return (
            <div className="media-empty" onClick={onEdit}>
                <span style={{ fontSize: 24 }}>📷</span>
                <p>Upload package images</p>
            </div>
        );
    }

    function next() {
        setIndex((prev) => (prev + 1) % media.length);
    }

    function prev() {
        setIndex((prev) => (prev - 1 + media.length) % media.length);
    }

    return (
    <div className="media-carousel-wrapper">

        {/* IMAGE }
        <div className="media-carousel">
        <div
            className="carousel-track"
            style={{ transform: `translateX(-${index * 100}%)` }}
        >
            {media.map((item, i) => (
            <div className="carousel-slide" key={i}>
                {item.type === "video" ? (
                <video src={item.url} controls />
                ) : (
                <img src={item.url} alt="" />
                )}
            </div>
            ))}
        </div>

        {media.length > 1 && (
            <>
            <button className="carousel-btn left" onClick={prev}>‹</button>
            <button className="carousel-btn right" onClick={next}>›</button>
            </>
        )}
        </div>

        {/* DOTS BELOW }
        {media.length > 1 && (
        <div className="carousel-dots outside">
            {media.map((_, i) => (
            <span
                key={i}
                className={`dot ${i === index ? "active" : ""}`}
                onClick={() => setIndex(i)}
            />
            ))}
        </div>
        )}

    </div>
    );
}
*/

/* MEDIA UPLOAD MODAL */
function MediaUploadModal({ mediaItems, setMediaItems, onClose }) {
    const [items, setItems] = useState(mediaItems);

    useEffect(() => {
        setItems(mediaItems);
    }, [mediaItems]);

    const [selectedIds, setSelectedIds] = useState([]);
    const [previewId, setPreviewId] = useState(null);

    // cleanup object URLs when modal unmounts
    useEffect(() => {
        return () => {
            items.forEach(item => {
                if (item.isNew && item.file) {
                    URL.revokeObjectURL(item.file);
                }
            });
        };
    }, []);

    /* FILE HANDLING */
    function handleFiles(e) {
        const files = Array.from(e.target.files);

        const newItems = files.map(file => ({
            id: crypto.randomUUID(),
            type: file.type.startsWith("video") ? "video" : "image",
            file,
            isNew: true
        }));

        setItems(prev => [...prev, ...newItems]);
    }

    /* SELECTION */
    function toggleSelect(index) {
        setSelectedIds(prev =>
            prev.includes(index)
                ? prev.filter(i => i !== index)
                : [...prev, index]
        );
    }

    function toggleSelectAll() {
        if (selectedIds.length === items.length) {
            setSelectedIds([]);
        } else {
            setSelectedIds(items.map((_, i) => i));
        }
    }

    /* DELETE */
    function deleteSelected() {
        setItems(prev =>
            prev.filter((_, i) => !selectedIds.includes(i))
        );
        setSelectedIds([]);
    }

    function removeSingle(index) {
        setItems(prev => prev.filter((_, i) => i !== index));
        setSelectedIds(prev => prev.filter(i => i !== index));
    }


    /* DRAG END*/
    function handleDragEnd(event) {
        const { active, over } = event;
        if (!over || active.id === over.id) return;

        setItems(prev => {
            const oldIndex = prev.findIndex(i => i.id === active.id);
            const newIndex = prev.findIndex(i => i.id === over.id);
            return arrayMove(prev, oldIndex, newIndex);
        });
    }

    return (
        <>
            {/*  MAIN MODAL*/}
            <div className="modal-backdrop">
                <div className="modal-container medium">

                    {/* HEADER */}
                    <div className="modal-header">
                        <h3>Upload Photos / Videos</h3>
                        <button className="small-button" onClick={onClose}>✕</button>
                    </div>

                    {/* BODY */}
                    <div className="media-upload-body">

                        {/* HIDDEN INPUTS */}
                        <input
                            type="file"
                            id="fileUpload"
                            multiple
                            accept="image/*,video/*"
                            hidden
                            onChange={(e) => {
                                handleFiles(e);
                                e.target.value = null;
                            }}
                        />

                        {/* ACTION BUTTONS */}
                        <div className="media-actions">

                            <button
                                className="action-button"
                                onClick={() =>
                                    document.getElementById("fileUpload").click()
                                }
                            >
                                📁 Choose files
                            </button>
                        </div>

                        {/* DESCRIPTION */}
                        <p className="media-helper-text">
                            Upload photos and videos from your device.
                        </p>
                        <p className="media-tip">
                            Tip: you can upload multiple photos and videos at once. You can also rearrange your upload
                            Tip: use <strong>Save selected only</strong> to keep specific media.
                        </p>

                        {/* TOOLBAR */}
                        <div className="media-toolbar-clean">
                            <div className="media-toolbar-left">
                                <button
                                    className={`select-all-btn ${selectedIds.length === items.length &&
                                        items.length > 0 ? "active" : ""
                                        }`}
                                    onClick={toggleSelectAll}
                                />

                                <span className="select-text">
                                    {selectedIds.length === items.length && items.length > 0
                                        ? "Unselect all"
                                        : "Select all"}
                                </span>
                                <span className="selected-count">
                                    {selectedIds.length} selected
                                </span>
                            </div>

                            <div className="media-toolbar-right">

                                {/* SAVE ALL — DEFAULT, SAFE FOR DRAFTS */}
                                <button
                                    className="upload-selected-btn"
                                    onClick={() => {
                                        setMediaItems(items);
                                        onClose();
                                    }}
                                >
                                    Save all changes
                                </button>

                                {/* SAVE SELECTED ONLY — EXPLICIT */}
                                <button
                                    className="upload-selected-btn secondary"
                                    disabled={selectedIds.length === 0}
                                    onClick={() => {
                                        const selectedItems = items.filter((_, i) =>
                                            selectedIds.includes(i)
                                        );
                                        setMediaItems(selectedItems);
                                        onClose();
                                    }}
                                >
                                    Save selected only
                                </button>

                                {/* DELETE */}
                                <button
                                    className="delete-selected-btn"
                                    disabled={selectedIds.length === 0}
                                    onClick={deleteSelected}
                                >
                                    Delete selected
                                </button>

                            </div>

                        </div>

                        {/* GRID (DRAGGABLE) */}
                        <DndContext
                            collisionDetection={closestCenter}
                            onDragEnd={handleDragEnd}
                        >
                            <SortableContext
                                items={items.map(i => i.id)}
                                strategy={rectSortingStrategy}
                            >
                                <div className="media-preview-grid">
                                    {items.map((item, index) => (
                                        <SortableMediaItem
                                            key={item.id}
                                            item={item}
                                            index={index}
                                            selected={selectedIds.includes(index)}
                                            toggleSelect={toggleSelect}
                                            removeSingle={removeSingle}
                                            setPreviewId={setPreviewId}
                                        />
                                    ))}
                                </div>
                            </SortableContext>
                        </DndContext>
                    </div>

                </div>
            </div>

            {/* PREVIEW MODAL*/}
            {previewId && (
                <div
                    className="modal-backdrop"
                    onClick={() => setPreviewId(null)}
                >
                    <div
                        className="modal-container small"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="modal-header">
                            <h4>Preview</h4>
                            <button
                                className="small-button"
                                onClick={() => setPreviewId(null)}
                            >
                                ✕
                            </button>
                        </div>

                        <div className="media-preview-full">
                            {(() => {
                                const item = items.find(f => f.id === previewId);
                                if (!item) return null;

                                const isVideo = item.type === "video";
                                const src = item.isNew
                                    ? URL.createObjectURL(item.file)
                                    : item.url;

                                return isVideo ? (
                                    <video src={src} controls autoPlay />
                                ) : (
                                    <img src={src} alt="preview" />
                                );
                            })()}
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}

/* SORTABLE ITEM */
function SortableMediaItem({
    item,
    index,
    selected,
    toggleSelect,
    setPreviewId
}) {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition
    } = useSortable({ id: item.id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition
    };

    const isVideo = item.type === "video";
    const src = item.isNew
        ? URL.createObjectURL(item.file)
        : item.url;

    return (
        <div
            ref={setNodeRef}
            style={style}
            className={`media-preview ${selected ? "selected" : ""}`}
            onClick={() => toggleSelect(index)}   //  CARD CLICK SELECT
            {...attributes}
        >
            {/*  ORDER BADGE */}
            <div className="order-badge">{index + 1}</div>

            {/*  CHECKBOX */}
            <input
                type="checkbox"
                className="media-checkbox"
                checked={selected}
                onClick={(e) => e.stopPropagation()}
                onChange={() => toggleSelect(index)}
            />

            {/*  PREVIEW */}
            <div
                className="preview-click"
                onClick={(e) => {
                    e.stopPropagation();
                    setPreviewId(item.id);
                }}
            >
                {isVideo ? (
                    <video src={src} />
                ) : (
                    <img src={src} alt="thumb" />
                )}
            </div>

            {/*  DRAG HANDLE ONLY */}
            <div
                className="drag-handle"
                {...listeners}
                onClick={(e) => e.stopPropagation()}
            >
                ☰
            </div>
        </div>
    );
}


function Itinerary({ itinerary, setItinerary, publishAttempted }) {
    const [editingDayId, setEditingDayId] = useState(null);
    console.log(itinerary)
    //   const [mediaIndex, setMediaIndex] = useState({});

    /* MEDIA NAVIGATION*/
    //   function nextMedia(dayId, total) {
    //     setMediaIndex(prev => ({
    //       ...prev,
    //       [dayId]: ((prev[dayId] || 0) + 1) % total
    //     }));
    //   }

    //   function prevMedia(dayId, total) {
    //     setMediaIndex(prev => ({
    //       ...prev,
    //       [dayId]: ((prev[dayId] || 0) - 1 + total) % total
    //     }));
    //   }

    /* UPDATE DAY FIELDS*/
    function updateDay(id, field, value) {
        setItinerary(prev =>
            prev.map(d =>
                d.id === id ? { ...d, [field]: value } : d
            )
        );
    }

    /* COLLAPSE TOGGLE*/
    function toggleCollapse(id) {
        setItinerary(prev =>
            prev.map(d =>
                d.id === id ? { ...d, collapsed: !d.collapsed } : d
            )
        );
    }

    return (
        <div className="itinerary-editor">

            {itinerary.map((day, index) => (
                <div className="itinerary-card" key={day.id}>

                    {/* HEADER (CLICKABLE)*/}
                    <div
                        className="itinerary-header clickable"
                        onClick={() => toggleCollapse(day.id)}
                    >
                        <h4>
                            Day {index + 1}
                            {day.title && (
                                <span className="day-title-preview">
                                    {" "}— {day.title.slice(0, 30)}
                                    {day.title.length > 30 ? "…" : ""}
                                </span>
                            )}
                        </h4>

                        <button
                            className="collapse-btn"
                            onClick={(e) => {
                                e.stopPropagation();
                                toggleCollapse(day.id);
                            }}
                        >
                            {day.collapsed ? "+" : "−"}
                        </button>
                    </div>

                    {/*  BODY */}
                    {!day.collapsed && (
                        <div className="details-card">

                            {/* LEFT — TEXT EDITING */}
                            <div className="details-text">

                                <div className={`form-group ${publishAttempted && !day.title ? "error" : ""}`}>
                                    <label>Day Title</label>
                                    <input
                                        maxLength={40}
                                        placeholder="Day title"
                                        value={day.title}
                                        onChange={e =>
                                            updateDay(day.id, "title", e.target.value)
                                        }
                                    />
                                    {publishAttempted && !day.title && (
                                        <span className="error-text">Day title required</span>
                                    )}

                                    <div className="char-counter">
                                        {day.title.length} / 40
                                    </div>
                                </div>

                                <div className="form-group">
                                    <label>Subheading</label>
                                    <input
                                        maxLength={80}
                                        placeholder="Short intro for the day"
                                        value={day.subheading}
                                        onChange={e =>
                                            updateDay(day.id, "subheading", e.target.value)
                                        }
                                    />
                                    <div className="char-counter">
                                        {day.subheading.length} / 80
                                    </div>
                                </div>

                                <div className={`form-group ${publishAttempted && !day.description ? "error" : ""}`}>
                                    <label>Day Description</label>
                                    <textarea
                                        rows={6}
                                        maxLength={700}
                                        placeholder={`Example:
                    • Arrival & airport pickup
                    • Hotel check-in
                    • Free time`}
                                        value={day.description}
                                        onChange={e =>
                                            updateDay(day.id, "description", e.target.value)
                                        }
                                    />
                                    {publishAttempted && !day.description && (
                                        <span className="error-text">Day description required</span>
                                    )}

                                    <div className={`char-counter ${day.description.length > 600 ? "warn" : ""}`}>
                                        {day.description.length} / 700
                                    </div>
                                </div>
                            </div>
                            {/* RIGHT — IMAGE / CAROUSEL */}
                            <div className="media-column">
                                <div className="media-box">
                                    <MediaCarousel
                                        media={day.media.map(item => ({
                                            id: item.public_id,
                                            url: item.isNew ? URL.createObjectURL(item.file) : item.url,
                                            type: item.type,
                                            isNew: item.isNew
                                        }))}
                                        onEdit={() => setEditingDayId(day.id)}
                                    />
                                </div>

                                <button
                                    className="edit-media-secondary"
                                    onClick={() => setEditingDayId(day.id)}
                                >
                                    ✏️ Edit media
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            ))}

            {/*MEDIA MODAL*/}
            {editingDayId && (
                <MediaUploadModal
                    mediaItems={
                        itinerary.find(d => d.id === editingDayId)?.media || []
                    }
                    setMediaItems={(items) => {
                        setItinerary(prev =>
                            prev.map(d =>
                                d.id === editingDayId
                                    ? { ...d, media: items }
                                    : d
                            )
                        );
                    }}
                    onClose={() => setEditingDayId(null)}
                />
            )}

        </div>
    );
}


function Terms({ terms, setTerms }) {
    const [isEditing, setIsEditing] = useState(false);

    function updateTerm(id, field, value) {
        if (!isEditing) return;

        setTerms(prev =>
            prev.map(t =>
                t.id === id ? { ...t, [field]: value } : t
            )
        );
    }

    function addTerm() {
        if (!isEditing) return;

        setTerms(prev => [
            ...prev,
            {
                id: crypto.randomUUID(),
                title: "",
                text: ""
            }
        ]);
    }

    function deleteTerm(id) {
        if (!isEditing) return;

        setTerms(prev => prev.filter(t => t.id !== id));
    }

    return (
        <div className="terms-editor">

            {/* TOOLBAR */}
            <div className="terms-toolbar">
                <div className="terms-hint">
                    These are your agency default terms
                </div>

                {!isEditing ? (
                    <button
                        className="terms-edit-btn"
                        onClick={() => setIsEditing(true)}
                    >
                        ✏️ Edit
                    </button>
                ) : (
                    <button
                        className="terms-lock-btn"
                        onClick={() => setIsEditing(false)}
                    >
                        🔒 Lock
                    </button>
                )}
            </div>


            {/* TERMS LIST */}
            {terms.map((term, index) => (
                <div className="terms-editor-card" key={term.id}>

                    {/* HEADER */}
                    <div className="terms-editor-header">
                        <h4>
                            {index + 1}. {term.title || "Untitled section"}
                        </h4>

                        {isEditing && (
                            <button
                                className="terms-delete-btn"
                                onClick={() => deleteTerm(term.id)}
                                title="Remove section"
                            >
                                ✕
                            </button>
                        )}

                    </div>

                    {/* TITLE */}
                    <input
                        className="terms-title-input"
                        placeholder="Section title"
                        value={term.title}
                        disabled={!isEditing}
                        onChange={e =>
                            updateTerm(term.id, "title", e.target.value)
                        }
                    />

                    {/* CONTENT */}
                    <textarea
                        className="terms-textarea"
                        placeholder="Write the terms for this section"
                        value={term.text}
                        disabled={!isEditing}
                        onChange={e =>
                            updateTerm(term.id, "text", e.target.value)
                        }
                        rows={4}
                    />
                </div>
            ))}

            {/* ADD BUTTON */}
            <div className="terms-add-wrapper">
                <button
                    className="add-circle"
                    disabled={!isEditing}
                    onClick={addTerm}
                    title={
                        isEditing
                            ? "Add section"
                            : "Unlock to add sections"
                    }
                >
                    +
                </button>
            </div>

        </div>
    );
}

