import { Chip } from "@mui/material";
import axios from "axios";
import { useNavigate, useParams } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { MdCalendarMonth } from "react-icons/md";
import Map from "../../components/map";
import dayjs from "dayjs";
import advancedFormat from "dayjs/plugin/advancedFormat";
import Loading from "../../components/loading";

dayjs.extend(advancedFormat);
const CLOUD_NAME = process.env.REACT_APP_CLOUD_NAME;

// Decide whether two place objects refer to the same real-world place
function isSamePlace(a, b) {
    if (!a || !b) return false;

    if (a.place_id && b.place_id) {
        return a.place_id === b.place_id;
    }

    return a.place_name === b.place_name && a.address === b.address;
}


export default function ViewTrip() {
    const navigate = useNavigate();
    const mapInstanceRef = useRef(null);
    const { id } = useParams();
    const tripId = id || null;
    const [loadingPage, setLoadingPage] = useState(true);
    const [trip, setTrip] = useState({ title: "", notes: "" });
    const [selectedPlaces, setSelectedPlaces] = useState([]);
    const [tripDates, setTripDates] = useState(null);
    const [tripDays, setTripDays] = useState([]);
    const [itinerary, setItinerary] = useState({});
    const [activeDay, setActiveDay] = useState(null);
    const [galleryPlaceIndex, setGalleryPlaceIndex] = useState(null);
    const [lightboxMedia, setLightboxMedia] = useState(null);
    const [hasItineraryData, setHasItineraryData] = useState(null);
    const iconColors = [
        "#46CDCF",
        "#e23e57",
        "#7045af",
        "#3498db",
        "#17b978",
        "#ec9b3b",
        "#2c365d",
        "#0c5d3c"
    ]

    const getTrip = async () => {
        axios.get(`/api/trip/${tripId}`)
            .then(async (res) => {
                if (res.data.success) {
                    const data = res.data.data;
                    setLoadingPage(false);
                    const { start_date, end_date, places, itineraries } = data;
                    const date = [dayjs(start_date), dayjs(end_date)];
                    setTrip(data);
                    setTripDates(date);
                    setSelectedPlaces(places ?? []);
                    setItinerary(itineraries ?? {});
                }
            }).catch((err) => {
                setLoadingPage(false);
                if (err.response.status === 401) {
                    navigate("/")
                }
                console.error(err.response.data.msg);
            })
    }

    useEffect(() => {
        if (!tripId) {
            navigate("/home")
        } else {
            getTrip();
        }
    }, [])

    useEffect(() => {
        if (trip.start_date && trip.end_date) {
            const date = [dayjs(trip.start_date), dayjs(trip.end_date)];
            handleDateChange(date);
        } else {
            setTripDates(null);
        }
        if (trip.places) {
            loadMedia(trip.places, trip.itineraries);
        }
    }, [trip]);

    useEffect(() => {
    }, [selectedPlaces, itinerary, activeDay, hasItineraryData]);

    const closeGallery = () => {
        setGalleryPlaceIndex(null);
    };

    const handleDateChange = (dates) => {
        if (!dates) {
            setItinerary({});
            return;
        }

        const [start, end] = dates;
        const newItinerary = { ...itinerary };
        const days = [];

        let current = start;
        while (current.isBefore(end) || current.isSame(end, "day")) {
            const key = current.format('YYYY-MM-DD');
            days.push(current);
            if (!newItinerary[key]) {
                newItinerary[key] = [];
            }
            current = current.add(1, "day");
        }

        setTripDates(dates);
        setTripDays(days);
        setItinerary(newItinerary);
        const hasItineraryData =
            days?.some((datekey) => {
                const key = dayjs(datekey).format("YYYY-MM-DD");
                return itinerary[key]?.length > 0;
            });
        setHasItineraryData(hasItineraryData);
    };

    function getMedia(rows) {
        const allMedia = rows.map((row) => {
            const fullUrl = row.url.startsWith("http")
                ? row.url
                : `https://res.cloudinary.com/${CLOUD_NAME}/image/upload/${row.url}`;

            return {
                _localId: `db-${row.media_id}`,       // stable id for gallery
                media_id: row.id ?? row.media_id,
                cloudinary_public_id: row.cloudinary_public_id,
                url: fullUrl,
                title: row.title,
                media_type: row.media_type === "video" ? "video" : "image",
                place_id: row.place_id,          // DB place_id
                place_name: row.place_name,
                accuracy_m: row.accuracy_m,
                lat: row.lat,
                lng: row.lng,
                created_at: row.created_at,
                address: row.address
            };
        });
        return allMedia;
    }

    async function loadMedia(places = [], itineraries = {}) {
        try {
            const res = await axios.get(`/api/multimedia/byId/${tripId}`, {
                withCredentials: true,
            });

            if (!res.data.success) {
                console.warn("Multimedia load failed:", res.data.msg);
                return;
            }

            const rows = res.data.data;
            const allMedia = await getMedia(rows);

            const mergedPlaces = places.map(place => {
                // filter media belonging to this place
                const relatedMedia = allMedia.filter(m => m.place_id === place.place_id);

                return {
                    ...place,
                    media: relatedMedia
                };
            });

            allMedia.forEach(media => {
                const pid = media.place_id;

                // loop through each day
                Object.keys(itineraries).forEach(day => {
                    itineraries[day] = itineraries[day].map(place => {

                        if (place.place_id === pid) {
                            // ensure media field exists
                            if (!place.media) place.media = [];

                            const exists = place.media.some(m => m.media_id === media.media_id);

                            if (!exists) {
                                place.media.push(media);
                            }
                        }

                        return place;
                    });
                });
            });

            setSelectedPlaces(mergedPlaces);

        } catch (err) {
            console.error("Failed to load media:", err);
        }
    }

    if (loadingPage) return <Loading />

    return (
        <div className="plan-main">
            <div className="side-banner">
                <div className="banner-nav">
                    <div className="logo-container" onClick={() => navigate(`/`)}>
                        <img
                            src="/images/logo-icon.png"
                            className="logo-icon"
                            alt="logo"
                        />
                        <p className="logo-name">tripmate</p>
                    </div>
                </div>
                <div
                    className="top-image"
                    style={{ backgroundImage: `url(${trip.image})` }}
                ></div>
                <div className="header">
                    <span className="trip-title-input">{trip.title}</span>
                    <span>
                        <Chip className="date"
                            icon={<MdCalendarMonth />}
                            label={
                                <>
                                    {dayjs(tripDates[0]).format("DD MMM YYYY")}
                                    <span> to </span>
                                    {dayjs(tripDates[1]).format("DD MMM YYYY")}
                                </>
                            }
                        />
                    </span>
                </div>
                <div className="content">
                    {(trip.notes !== "" && trip.notes !== null) && (
                        <div>
                            <div className="content-section notes">
                                <h4 className="section-header">Notes</h4>
                                {trip.notes}
                            </div>

                            <div className="space">
                                <div className="line"></div>
                            </div>
                        </div>
                    )}
                    {selectedPlaces.length > 0 && (
                        <>
                            <div className="content-section place">
                                <div className="place-section">
                                    <div className="trip-places">
                                        <h4 className="section-header mb-0">
                                            Places to Visit
                                        </h4>
                                        {selectedPlaces?.map((item, index) =>
                                            item.place_name && (
                                                <div key={index}>
                                                    <div className="place">
                                                        <div className="waypoint-container">
                                                            <div className="waypoint-icon" style={{ backgroundColor: iconColors[0] }}>{item.place_order}</div>
                                                        </div>
                                                        {/* <span className="number">{item.place_order}</span> */}
                                                        <div className="place-detail" key={index}>
                                                            <div>
                                                                <h4>{item.place_name}</h4>
                                                                <b>{item.address}</b>
                                                                <p className="overview">{item?.overview ?? "No overview."}</p>
                                                            </div>
                                                        </div>
                                                        <div className="image-container">
                                                            {item.image ? (
                                                                <img className="place-image" src={item.image} alt={`${item.image}`} />
                                                            ) : (
                                                                <div className="place-image unavailable">No Image Found</div>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <div>
                                                        <p className="multimedia-title">Attached Media</p>
                                                        {item.media && item.media.length > 0 ? (
                                                            <div className="multimedia-container">
                                                                {(item.media[0].media_type === "video" ||
                                                                    item.media[0].mediaType === "video") ? (
                                                                    <video
                                                                        className="multimedia"
                                                                        src={item.media[0].url}
                                                                        muted
                                                                        playsInline
                                                                        preload="metadata"
                                                                        style={{ cursor: "pointer" }}
                                                                        onClick={() => setGalleryPlaceIndex(index)}
                                                                    />
                                                                ) : (
                                                                    <img
                                                                        className="multimedia"
                                                                        src={item.media[0].url}
                                                                        alt={item.media[0].title}
                                                                        style={{ cursor: "pointer" }}
                                                                        onClick={() => setGalleryPlaceIndex(index)}
                                                                    />
                                                                )}

                                                                <p
                                                                    style={{ cursor: "pointer" }}
                                                                    onClick={() => setGalleryPlaceIndex(index)}
                                                                >
                                                                    View all ({item.media.length}) &gt;&gt;
                                                                </p>
                                                            </div>
                                                        ) : (
                                                            <p className="empty-message">No media yet.</p>
                                                        )}
                                                    </div>
                                                </div>
                                            )
                                        )}
                                    </div>
                                </div>
                            </div>
                            <div className="space place">
                                <div className="line"></div>
                            </div>
                        </>
                    )}

                    {hasItineraryData &&
                        <div className="content-section itinerary">
                            <div className="itinerary-section">
                                <div style={{ textAlign: 'right' }}>
                                    <h4 className="section-header">
                                        Itinerary
                                        <div className="date-picker">
                                            <Chip className="date"
                                                icon={<MdCalendarMonth />}
                                                label={
                                                    <>
                                                        {dayjs(tripDates[0]).format("DD MMM YYYY")}
                                                        <span> to </span>
                                                        {dayjs(tripDates[1]).format("DD MMM YYYY")}
                                                    </>
                                                }
                                            />
                                        </div>
                                    </h4>
                                </div>
                                {tripDays.length > 0 ?
                                    tripDays
                                        .filter((datekey) => {
                                            const key = dayjs(datekey).format("YYYY-MM-DD");
                                            return itinerary[key]?.length > 0;
                                        })
                                        .map((datekey, i) => {
                                            const date = dayjs(datekey);
                                            return (
                                                <div key={date.format("YYYY-MM-DD")} className="itinerary-container">
                                                    <div className="itinerary-header">
                                                        <h4>{date.format("dddd, MMMM Do")} (Day {i + 1})</h4>
                                                    </div>

                                                    {itinerary[date.format("YYYY-MM-DD")].map((item, index) => (
                                                        item.place_name &&
                                                        <div key={index}>
                                                            <div
                                                                className="place"
                                                                onClick={() => setActiveDay(prev => prev === i + 1 ? null : i + 1)}
                                                                style={{
                                                                    borderLeft: (activeDay > 0 && activeDay === i + 1)
                                                                        ? `3px solid ${iconColors[i + 1]}`
                                                                        : "none"
                                                                }}
                                                            >
                                                                <div className="waypoint-container">
                                                                    <div className="waypoint-icon" style={{ backgroundColor: iconColors[i + 1] }}>{item.place_order}</div>
                                                                </div>
                                                                {/* <span className="number">{item.place_order}</span> */}
                                                                <div className="place-detail" key={index}>
                                                                    <div>
                                                                        <h4>{item.place_name}</h4>
                                                                        <b>{item.address}</b>
                                                                        <p className="overview">{item?.overview ?? "No overview."}</p>
                                                                    </div>
                                                                </div>
                                                                <div className="image-container">
                                                                    {item.image ? (
                                                                        <img className="place-image" src={item.image} alt={`${item.image}`} />
                                                                    ) : (
                                                                        <div className="place-image unavailable">No Image Found</div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                            <div>
                                                                <p className="multimedia-title">
                                                                    Attached Media
                                                                </p>
                                                                {item.media && item.media.length > 0 ? (
                                                                    <div className="multimedia-container">
                                                                        {(item.media[0].media_type === "video" ||
                                                                            item.media[0].mediaType === "video") ? (
                                                                            <video
                                                                                className="multimedia"
                                                                                src={item.media[0].url}
                                                                                muted
                                                                                playsInline
                                                                                preload="metadata"
                                                                                style={{ cursor: "pointer" }}
                                                                                onClick={() => {
                                                                                    let placeIdx = selectedPlaces.findIndex((p) =>
                                                                                        isSamePlace(p, item)
                                                                                    );

                                                                                    if (placeIdx === -1) {
                                                                                        const newIndex = selectedPlaces.length;
                                                                                        setSelectedPlaces([
                                                                                            ...selectedPlaces,
                                                                                            { ...item, place_order: newIndex + 1 },
                                                                                        ]);
                                                                                        placeIdx = newIndex;
                                                                                    }

                                                                                    setGalleryPlaceIndex(placeIdx);
                                                                                }}
                                                                            />
                                                                        ) : (
                                                                            <img
                                                                                className="multimedia"
                                                                                src={item.media[0].url}
                                                                                alt={item.media[0].title}
                                                                                style={{ cursor: "pointer" }}
                                                                                onClick={() => {
                                                                                    let placeIdx = selectedPlaces.findIndex((p) =>
                                                                                        isSamePlace(p, item)
                                                                                    );

                                                                                    if (placeIdx === -1) {
                                                                                        const newIndex = selectedPlaces.length;
                                                                                        setSelectedPlaces([
                                                                                            ...selectedPlaces,
                                                                                            { ...item, place_order: newIndex + 1 },
                                                                                        ]);
                                                                                        placeIdx = newIndex;
                                                                                    }

                                                                                    setGalleryPlaceIndex(placeIdx);
                                                                                }}
                                                                            />
                                                                        )}

                                                                        <p
                                                                            style={{ cursor: "pointer" }}
                                                                            onClick={() => {
                                                                                let placeIdx = selectedPlaces.findIndex((p) =>
                                                                                    isSamePlace(p, item)
                                                                                );

                                                                                if (placeIdx === -1) {
                                                                                    const newIndex = selectedPlaces.length;
                                                                                    setSelectedPlaces([
                                                                                        ...selectedPlaces,
                                                                                        { ...item, place_order: newIndex + 1 },
                                                                                    ]);
                                                                                    placeIdx = newIndex;
                                                                                }

                                                                                setGalleryPlaceIndex(placeIdx);
                                                                            }}
                                                                        >
                                                                            View all ({item.media.length}) &gt;&gt;
                                                                        </p>
                                                                    </div>
                                                                ) : (
                                                                    <p className="empty-message">No media yet for this stop.</p>
                                                                )}
                                                            </div>
                                                        </div>

                                                    ))}
                                                </div>
                                            )
                                        }) : (
                                        <div className="empty-container" style={{ width: "300px", margin: "auto" }}>
                                            <p className="empty-message">
                                                Your itinerary is empty. Select a start and end
                                                date to organize your days — you can always change this later.
                                            </p>
                                        </div>
                                    )}
                            </div>
                        </div>
                    }
                </div>
            </div>

            <div className="map">
                {trip &&
                    <Map
                        country={trip.destination}
                        selectedPlaces={selectedPlaces}
                        itinerary={itinerary}
                        onMapLoad={(map) => mapInstanceRef.current = map}
                        enlargeMarker={activeDay}
                    />
                }
            </div>

            {/* GALLERY MODAL */}
            {
                galleryPlaceIndex !== null &&
                selectedPlaces[galleryPlaceIndex] &&
                selectedPlaces[galleryPlaceIndex].media &&
                selectedPlaces[galleryPlaceIndex].media.length > 0 && (
                    <div
                        onClick={closeGallery}
                        style={{
                            position: "fixed",
                            inset: 0,
                            backgroundColor: "rgba(0,0,0,0.65)",
                            display: "flex",
                            justifyContent: "center",
                            alignItems: "center",
                            zIndex: 9999,
                        }}
                    >
                        <div
                            onClick={(e) => e.stopPropagation()}
                            style={{
                                maxWidth: "900px",
                                width: "90vw",
                                maxHeight: "90vh",
                                background: "white",
                                borderRadius: 12,
                                padding: "1rem 1.25rem",
                                boxShadow: "0 10px 40px rgba(0,0,0,0.35)",
                                display: "flex",
                                flexDirection: "column",
                                gap: "0.75rem",
                            }}
                        >
                            {(() => {
                                const galleryPlace = selectedPlaces[galleryPlaceIndex];

                                return (
                                    <>
                                        <div
                                            style={{
                                                display: "flex",
                                                justifyContent: "space-between",
                                                alignItems: "center",
                                                marginBottom: "0.25rem",
                                            }}
                                        >
                                            <div>
                                                <div style={{ fontWeight: 600 }}>
                                                    Media at {galleryPlace.place_name}
                                                </div>
                                                <div
                                                    style={{
                                                        fontSize: "0.8rem",
                                                        color: "#6b7280",
                                                        marginTop: 2,
                                                    }}
                                                >
                                                    {galleryPlace.media.length} item
                                                    {galleryPlace.media.length > 1 ? "s" : ""}
                                                </div>
                                            </div>

                                            <div
                                                style={{
                                                    display: "flex",
                                                    gap: "0.5rem",
                                                    alignItems: "center",
                                                }}
                                            >
                                                <button
                                                    onClick={closeGallery}
                                                    style={{
                                                        border: "none",
                                                        background: "transparent",
                                                        fontSize: "1.3rem",
                                                        cursor: "pointer",
                                                    }}
                                                >
                                                    ✕
                                                </button>
                                            </div>
                                        </div>
                                    </>
                                );
                            })()}

                            {/* media grid */}
                            <div
                                style={{
                                    display: "grid",
                                    gridTemplateColumns:
                                        "repeat(auto-fill, minmax(140px, 1fr))",
                                    gap: "0.75rem",
                                    overflowY: "auto",
                                    paddingBottom: "0.25rem",
                                }}
                            >
                                {selectedPlaces[galleryPlaceIndex].media.map((m) => {
                                    return (
                                        <div
                                            key={m._localId}
                                            style={{
                                                position: "relative",
                                                borderRadius: 10,
                                                overflow: "hidden",
                                                background: "#f3f4f6",
                                                cursor: "pointer",
                                            }}
                                        >
                                            <button
                                                onClick={() =>
                                                    setLightboxMedia({
                                                        ...m,
                                                        placeIndex: galleryPlaceIndex,
                                                    })
                                                }
                                                style={{
                                                    padding: 0,
                                                    margin: 0,
                                                    border: "none",
                                                    width: "100%",
                                                    height: "100%",
                                                    background: "transparent",
                                                }}
                                                title={m.title}
                                            >
                                                {(m.media_type === "video" || m.mediaType === "video") ? (
                                                    <video
                                                        src={m.url}
                                                        style={{
                                                            width: "100%",
                                                            height: 130,
                                                            objectFit: "cover",
                                                            display: "block",
                                                            backgroundColor: "#000",
                                                        }}
                                                        muted
                                                    />
                                                ) : (
                                                    <img
                                                        src={m.url}
                                                        alt={m.title}
                                                        style={{
                                                            width: "100%",
                                                            height: 130,
                                                            objectFit: "cover",
                                                            display: "block",
                                                        }}
                                                    />
                                                )}
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                )
            }

            {/* LIGHTBOX FOR SINGLE MEDIA */}
            {lightboxMedia && (
                <div
                    onClick={() => setLightboxMedia(null)}
                    style={{
                        position: "fixed",
                        inset: 0,
                        backgroundColor: "rgba(0,0,0,0.65)",
                        display: "flex",
                        justifyContent: "center",
                        alignItems: "center",
                        zIndex: 9999,
                    }}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            maxWidth: "90vw",
                            maxHeight: "90vh",
                            background: "#0f172a",
                            borderRadius: 12,
                            padding: "0.75rem",
                            boxShadow: "0 10px 40px rgba(0,0,0,0.4)",
                            display: "flex",
                            flexDirection: "column",
                            gap: "0.5rem",
                        }}
                    >
                        <div
                            style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                color: "white",
                                marginBottom: "0.25rem",
                            }}
                        >
                            <span style={{ fontSize: "0.9rem" }}>
                                {lightboxMedia.title || "Media"}
                            </span>
                            <button
                                onClick={() => setLightboxMedia(null)}
                                style={{
                                    background: "transparent",
                                    color: "white",
                                    border: "none",
                                    fontSize: "1.2rem",
                                    cursor: "pointer",
                                }}
                            >
                                ✕
                            </button>
                        </div>

                        {(lightboxMedia.media_type === "video" || lightboxMedia.mediaType === "video") ? (
                            <video
                                src={lightboxMedia.url}
                                controls
                                style={{
                                    maxWidth: "80vw",
                                    maxHeight: "75vh",
                                    borderRadius: 10,
                                    background: "black",
                                }}
                            />
                        ) : (
                            <img
                                src={lightboxMedia.url}
                                alt={lightboxMedia.title}
                                style={{
                                    maxWidth: "80vw",
                                    maxHeight: "75vh",
                                    borderRadius: 10,
                                    objectFit: "contain",
                                    background: "black",
                                }}
                            />
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}