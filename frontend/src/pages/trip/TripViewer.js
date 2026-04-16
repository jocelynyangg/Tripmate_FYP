import { Autocomplete, TextField, Tooltip } from "@mui/material";
import axios from "axios";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { act, useEffect, useRef, useState } from "react";
import { MdAutoFixHigh, MdCameraAlt, MdDeleteOutline, MdEdit } from "react-icons/md";
import { FaRoute } from "react-icons/fa";
import Snackbar from "../../components/snackbar";
import { getImageList, getUnsplashImages, getTopVisitedPlaces, getWikipediaImage, removeSpaces } from "../../common/utils";
import Map from "../../components/map";
import ImageCarouselSlide from "../../components/image-carousel-slide";
import { DatePicker } from "antd";
import dayjs from "dayjs";
import advancedFormat from "dayjs/plugin/advancedFormat";
import CloudinaryUploader from "../../components/upload";
import Modal from "../../components/modal";
import { MdBrokenImage } from "react-icons/md";
import Loading from "../../components/loading";
import { getCode } from "country-list";
import "./ShareModal.css";

dayjs.extend(advancedFormat);
const CLOUD_NAME = process.env.REACT_APP_CLOUD_NAME;

// Simple distance (km) using Haversine formula
function distanceKm(lat1, lng1, lat2, lng2) {
    const R = 6371; // km
    const toRad = (d) => (d * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) *
        Math.cos(toRad(lat2)) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

const MAX_LINK_DISTANCE_KM = 1.5;

// Decide whether two place objects refer to the same real-world place
function isSamePlace(a, b) {
    if (!a || !b) return false;

    if (a.place_id && b.place_id) {
        return a.place_id === b.place_id;
    }

    return a.place_name === b.place_name && a.address === b.address;
}

// Remove media (by _localId) from a single place object
function stripMediaFromPlace(place, localIds) {
    if (!place.media) return place;
    return {
        ...place,
        media: place.media.filter((m) => !localIds.includes(m._localId)),
    };
}

export default function PlanTrip() {
    const navigate = useNavigate();
    const placesInputRef = useRef();
    const itineraryInputRefs = useRef({});
    const mapInstanceRef = useRef(null);

    const { id } = useParams();
    const tripId = id || null;

    // const rawCountry = queryParams.get("country");
    // const country =
    //     rawCountry && rawCountry !== "null" && rawCountry !== "undefined"
    //         ? rawCountry
    //         : "";

    const [snackbar, setSnackbar] = useState({ open: false });
    const [loadingPage, setLoadingPage] = useState(true);

    const [trip, setTrip] = useState({ title: "", notes: "" });
    const [place, setPlace] = useState("");
    const [places, setPlaces] = useState([]);
    const [selectedPlaces, setSelectedPlaces] = useState([]);
    const selectedPlacesRef = useRef([]);

    const [headerImage, setHeaderImage] = useState("");
    const [exploreContent, setExploreContent] = useState({});
    const [tripDates, setTripDates] = useState(null);
    const [tripDays, setTripDays] = useState([]);
    const [itinerary, setItinerary] = useState({});
    const [inputValues, setInputValues] = useState({});

    const [activeDay, setActiveDay] = useState(null);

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

    const [media, setMedia] = useState(null);

    // upload modal + context state
    const [openUploadModal, setOpenUploadModal] = useState(false);
    const [uploadContext, setUploadContext] = useState(null);

    // gallery / lightbox
    const [galleryPlaceIndex, setGalleryPlaceIndex] = useState(null);
    const [gallerySelection, setGallerySelection] = useState([]);
    const [lightboxMedia, setLightboxMedia] = useState(null);

    const [currentUserId, setCurrentUserId] = useState(null);

    // unassigned media
    const [unassignedMedia, setUnassignedMedia] = useState([]);
    const [showUnassignedModal, setShowUnassignedModal] = useState(false);
    const [unassignedSelection, setUnassignedSelection] = useState([]);

    const [isShareModalOpen, setIsShareModalOpen] = useState(false);
    const [sharePermission, setSharePermission] = useState('view'); // 'edit' or 'view'


    useEffect(() => {
        if (showUnassignedModal && unassignedMedia.length === 0) {
            setShowUnassignedModal(false);
        }
    }, [unassignedMedia, showUnassignedModal]);

    // All possible places you can assign media to (Places to Visit + Itinerary stops)
    const assignTargets = [
        ...selectedPlaces.map((p, i) => ({
            kind: "place",
            index: i,
            label: `Place · ${p.place_name}`,
            place: p,
        })),
        ...Object.entries(itinerary).flatMap(([dateKey, dayArr]) =>
            dayArr.map((p, i) => ({
                kind: "itinerary",
                dateKey,
                index: i,
                label: `${dateKey} · ${p.place_name}`,
                place: p,
            }))
        ),
    ];

    // same real-world place should only appear once in dropdown
    const uniqueAssignTargets = assignTargets.filter((t, idx, arr) => {
        const key = t.place.place_id || `${t.place.place_name}|${t.place.address}`;

        return (
            idx ===
            arr.findIndex((x) => {
                const otherKey =
                    x.place.place_id || `${x.place.place_name}|${x.place.address}`;
                return otherKey === key;
            })
        );
    });

    // auto-assign unassigned by geotag
    useEffect(() => {
        if (!unassignedMedia.length) return;

        const toAutoAssign = [];
        const unassignMedia = [];

        unassignedMedia.forEach((m) => {
            let best = null;
            let bestDist = Infinity;

            uniqueAssignTargets.forEach((t) => {
                const p = t.place;
                if (!p.latitude || !p.longitude) return;

                const d = distanceKm(m.lat, m.lng, p.latitude, p.longitude);
                if (d < bestDist) {
                    bestDist = d;
                    best = t;
                }
            });

            if (best && bestDist <= MAX_LINK_DISTANCE_KM) {
                toAutoAssign.push({ media: m, target: best });
            } else {
                unassignMedia.push({ media: m });
            }
        });

        toAutoAssign.forEach(({ media, target }) => {
            handleAssignUnassigned(media, target);
        });

        unassignMedia.forEach(({ media }) => {
            handleUnassignedPlaces(media);
        });

    }, [unassignedMedia, /*selectedPlaces, itinerary*/]);



    // Mirror media to all matching itinerary items for that place
    const addMediaToItineraryPlace = (placeObj, mediaObj) => {
        setItinerary((prev) => {
            const copy = { ...prev };

            Object.keys(copy).forEach((dateKey) => {
                copy[dateKey] = copy[dateKey].map((p) =>
                    isSamePlace(p, placeObj)
                        ? { ...p, media: [...(p.media || []), mediaObj] }
                        : p
                );
            });

            return copy;
        });
    };

    // Mirror media to matching "Places to Visit" entry (if any)
    const addMediaToSelectedPlace = (placeObj, mediaObj) => {
        setSelectedPlaces((prev) =>
            prev.map((p) =>
                isSamePlace(p, placeObj)
                    ? { ...p, media: [...(p.media || []), mediaObj] }
                    : p
            )
        );
    };

    const handleCloseSnackbar = () => {
        setSnackbar((prev) => ({ ...prev, open: false }));
    };
    /*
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
                        await setSelectedPlaces(places ?? []);
                        setItinerary(itineraries ?? {});
                        loadUnassinedMedia();
                    }
                }).catch((err) => {
                    setLoadingPage(false);
                    setSnackbar({ open: true, severity: "error", message: err.response.data.msg, autoHideDuration: 5000 })
                })
        }
    */

    const getTrip = async () => {
        axios.get(`/api/trip/${tripId}`)
            .then(async (res) => {
                if (res.data.success) {
                    const data = res.data.data;
                    setLoadingPage(false);

                    const { start_date, end_date, places, itineraries } = data;

                    setTrip(data);
                    setTripDates([dayjs(start_date), dayjs(end_date)]);

                    // 1️⃣ hydrate places + itinerary WITH media
                    await loadMedia(places ?? [], itineraries ?? {});

                    // 2️⃣ THEN load unassigned (safe now)
                    loadUnassinedMedia();
                }
            })
            .catch((err) => {
                setLoadingPage(false);
                setSnackbar({
                    open: true,
                    severity: "error",
                    message: err.response.data.msg,
                    autoHideDuration: 5000
                });
            });
    };
    const handleChangeTrip = (name, value) => {
        setTrip((prev) => ({
            ...prev,
            [name]: value
        }));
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

        if (trip.places && selectedPlaces.length === 0) {
            loadMedia(trip.places, trip.itineraries);
        }
        /*
                if (trip.places) {
                    loadMedia(trip.places, trip.itineraries);
                }
        */
        const country = trip.destination;
        if (country) {
            getHeaderImage();
            getTopVisitedPlaces(country, ["tourist attractions", "restaurants"])
                .then((res) => {
                    let touristImg;
                    let resImg;

                    const tourist = res.find(d => d.type === "tourist attractions");
                    touristImg = tourist?.image ?? null;

                    const restaurants = res.find(d => d.type === "restaurants");
                    resImg = restaurants?.image ?? null;

                    const content = [
                        {
                            "image": touristImg,
                            "title": `Best Attrations in ${country}`,
                            "description": "Most often-seen on the web",
                            "author": "Tripmate"
                        }, {
                            "image": resImg,
                            "title": `Best Restaurants in ${country}`,
                            "description": "Most often-seen on the web",
                            "author": "Tripmate"
                        }
                    ];
                    setExploreContent(content);
                });
        }

    }, [trip]);

    useEffect(() => {
        const country = trip.destination;

        if (country) {
            const code = getCode(country);

            if (!placesInputRef.current || !itineraryInputRefs.current) return;


            const autocomplete = new window.google.maps.places.Autocomplete(
                placesInputRef.current,
                {
                    types: ["establishment"],
                    componentRestrictions: { country: code }
                }
            );

            const listener = autocomplete.addListener("place_changed", async () => {
                const place = autocomplete.getPlace();
                await addPlace(place);
                placesInputRef.current.value = "";
            });

            const listeners = [];

            Object.entries(itineraryInputRefs.current).forEach(([dateKey, input]) => {
                if (!input) return;

                const auto = new window.google.maps.places.Autocomplete(input, {
                    types: ["establishment"],
                    componentRestrictions: { country: code }
                });

                const listener = auto.addListener("place_changed", async () => {
                    const place = auto.getPlace();
                    await addItineraryPlace(dateKey, place);
                    input.value = "";
                });

                listeners.push(listener);
            });


            return () => {
                window.google.maps.event.removeListener(listener);
                listeners.forEach(l =>
                    window.google.maps.event.removeListener(l)
                );
            };
        }

    }, [trip, itinerary]);

    // const addPlace = async (place) => {
    //     const image = await getPlaceImage(place.place_id);

    //     const currPlace = {
    //         place_order: 0,
    //         place_id: place.place_id,
    //         place_name: place.name,
    //         longitude: Number(place.geometry.location.lng()),
    //         latitude: Number(place.geometry.location.lat()),
    //         overview: place?.editorial_summary?.overview ?? null,
    //         address: place.formatted_address,
    //         image
    //     };
    //     setSelectedPlaces(prevPlaces => {
    //         const combinedPlaces = [...prevPlaces, {...currPlace, place_order: prevPlaces.length + 1 }];
    //         getImageList(combinedPlaces, "image").then(updated => setSelectedPlaces(updated));
    //         return places;
    //     });
    // }

    // async function getPlaceImage(place_id) {
    //     try {
    //         const res = await axios.get(`/api/images/places/all/${place_id}`);
    //         if (res.data.success) {
    //             const data = res.data.data;
    //             if (data.length > 0) {
    //                 return data[0].image_url;
    //             } else {
    //                 return null;
    //             }
    //         }
    //         return null;
    //     } catch (err) {
    //         console.error(err);
    //         return null;
    //     }
    // }

    // current user
    useEffect(() => {
        axios
            .get("/api/users/current", { withCredentials: true })
            .then((res) => {
                if (res.data.success) {
                    const user = res.data.data;
                    setCurrentUserId(user.id);
                }
            })
            .catch((err) => {
                if (err.response) {
                    console.error(
                        "Failed to get current user:",
                        err.response.data.msg ?? err.message
                    );
                } else {
                    console.error("Failed to get current user:", err.message);
                }
            });
    }, []);

    // reset gallery selection when gallery place changes
    useEffect(() => {
        setGallerySelection([]);
    }, [galleryPlaceIndex]);

    const toggleGallerySelect = (localId) => {
        setGallerySelection((prev) =>
            prev.includes(localId)
                ? prev.filter((id) => id !== localId)
                : [...prev, localId]
        );
    };

    const closeGallery = () => {
        setGalleryPlaceIndex(null);
        setGallerySelection([]);
    };

    // function filterPlace(value) {
    //     if (value) {
    //         axios.get(`/api/places/filter/${value}`).then(async (res) => {
    //             if (res.data.success) {
    //                 const data = res.data.data;
    //                 setPlaces(data);
    //             }
    //         });
    //     }
    // }

    const addPlace = async (place) => {
        if (!place.place_id) {
            setSnackbar({
                open: true,
                message: "Place not found.",
                severity: "warning",
                autoHideDuration: 5000,
            });
            return;
        }

        var image = (await getUnsplashImages(place.name)) ?? null;
        if (!image) {
            image = (await getWikipediaImage(place.name)) ?? null;
        }

        const currPlace = {
            place_order: 0,
            place_id: place.place_id,
            place_name: place.name,
            longitude: Number(place.geometry.location.lng()),
            latitude: Number(place.geometry.location.lat()),
            overview: place?.editorial_summary?.overview ?? null,
            address: place.formatted_address,
            image,
        };

        setSelectedPlaces((prev) => {
            const combined = [
                ...prev,
                {
                    ...currPlace,
                    place_order: prev.length + 1,
                    media: [], // temp empty
                },
            ];

            // 🔑 Re-hydrate media from DB
            loadMedia(combined, itinerary);

            return combined;
        });
    };
    /*
        const addPlace = async (place) => {
            if (!place.place_id) {
                setSnackbar({ open: true, message: "Place not found.", severity: "warning", autoHideDuration: 5000 });
                return
            }
            setPlace("");
            const image = (await getWikipediaImage(place.name)) ?? null;
            // const placeData = {
            //     // place_id: place.google_id,
            //     // place_name: place.place_name,
            //     // address: place.address,
            //     // longitude: Number(place.longitude),
            //     // latitude: Number(place.latitude),
            //     // overview: place.overview
            //     place_id: place.place_id,
            //     place_name: place.name,
            //     longitude: Number(place.geometry.location.lng()),
            //     latitude: Number(place.geometry.location.lat()),
            //     overview: place?.editorial_summary?.overview ?? null,
            //     address: place.formatted_address,
    
            // };
    
            let mediaFromSelected = [];
            const matchInSelected = selectedPlaces.find((p) =>
                isSamePlace(p, place)
            );
            if (matchInSelected && matchInSelected.media) {
                mediaFromSelected = matchInSelected.media;
            }
    
            // const places = [...selectedPlaces];
            // const index = places.length;
    
            const currPlace = {
                place_order: 0,
                place_id: place.place_id,
                place_name: place.name,
                longitude: Number(place.geometry.location.lng()),
                latitude: Number(place.geometry.location.lat()),
                overview: place?.editorial_summary?.overview ?? null,
                address: place.formatted_address,
                image
            };
    
            setSelectedPlaces(prevPlaces => {
                const combinedPlaces = [...prevPlaces, { ...currPlace, place_order: prevPlaces.length + 1, media: mediaFromSelected }];
                // getImageList(combinedPlaces, "image").then(updated => setSelectedPlaces(updated));
                loadMedia(combinedPlaces, itinerary);
                loadUnassinedMedia();
                return combinedPlaces;
            });
    
            // const newPlace = {
            //     place_order: index + 1,
            //     ...placeData,
            //     image,
            //     // media: mediaFromItinerary,
            // };
    
            // await places.push(newPlace);
    
            // setSelectedPlaces(places);
        };
    */
    const addItineraryPlace = async (date, place, type) => {
        if (!place.place_id) {
            setSnackbar({ open: true, message: "Place not found.", severity: "warning", autoHideDuration: 5000 });
            return
        }
        var image = (await getUnsplashImages(place.name)) ?? null;
        if (!image) {
            image = (await getWikipediaImage(place.name)) ?? null;
        }
        const placeData = {
            // place_id: place.google_id,
            // place_name: place.place_name,
            // address: place.address,
            // longitude: Number(place.longitude),
            // latitude: Number(place.latitude),
            // overview: place.overview
            place_id: place.place_id,
            place_name: place.name,
            longitude: Number(place.geometry.location.lng()),
            latitude: Number(place.geometry.location.lat()),
            overview: place?.editorial_summary?.overview ?? null,
            address: place.formatted_address,
        };

        const newItinerary = { ...itinerary };
        if (!newItinerary[date]) {
            newItinerary[date] = [];
        }

        const index = newItinerary[date].length;

        // let mediaFromItinerary = [];
        // Object.values(itinerary).forEach((dayArr) => {
        //     dayArr.forEach((p) => {
        //         if (isSamePlace(p, place) && p.media && p.media.length > 0) {
        //             mediaFromItinerary = [...mediaFromItinerary, ...p.media];
        //         }
        //     });
        // });

        const newPlace = {
            place_order: index + 1,
            ...placeData,
            image,
            // media: mediaFromItinerary,
        };
        newItinerary[date].push(newPlace);
        loadMedia(selectedPlacesRef.current, newItinerary);
        loadUnassinedMedia();
        setItinerary(newItinerary);
    };

    const removePlace = (index) => {
        const places = selectedPlaces.filter((_, i) => i !== index).map((item, i) => ({
            ...item,
            place_order: i + 1
        }));
        setSelectedPlaces(places);
    }

    const removeItineraryPlace = (date, index) => {
        const key = date.format('YYYY-MM-DD');
        const newItinerary = { ...itinerary };
        newItinerary[key] = newItinerary[key].filter((_, i) => i !== index);
        newItinerary[key] = newItinerary[key].map((item, i) => ({
            ...item,
            place_order: i + 1,
        }));

        setItinerary(newItinerary);
    }

    const optimizeRoute = (datekey, places) => {
        axios.post("/api/places/optimize-route", { places })
            .then((res) => {
                if (res.data.success) {
                    const newItinerary = { ...itinerary };
                    const optimizedPlace = res.data.data;
                    newItinerary[datekey] = optimizedPlace;
                    setItinerary(newItinerary);
                }
            })
            .catch((err) => {
                setSnackbar({ open: true, severity: "error", message: err.response.data.msg, autoHideDuration: 5000 })
            })
    }

    const getHeaderImage = () => {
        const image = `/images/${removeSpaces(trip.destination?.toLowerCase())}.jpg`;
        setHeaderImage(image);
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
    };

    /*
        const saveTrip = async () => {
            let start_date;
            let end_date;
            if (tripDates) {
                [start_date, end_date] = tripDates;
            }
    
            const tripData = {
                ...trip,
                start_date: dayjs(start_date).format('YYYY-MM-DD'),
                end_date: dayjs(end_date).format('YYYY-MM-DD'),
                is_template: 0
            };
    
            if (tripData && tripId) {
                axios.post(`/api/trip/update`, { trip: tripData, places: selectedPlaces, itineraries: itinerary })
                    .then(async (res) => {
                        if (res.data.success) {
                            setSnackbar({ open: true, severity: "success", message: res.data.msg, autoHideDuration: 5000 });
                            getTrip();
                        }
                    }).catch((err) => {
                        setSnackbar({ open: true, severity: "error", message: err.response.data.msg, autoHideDuration: 5000 })
                    })
            }
            else {
                setSnackbar({ open: true, severity: "error", message: "Trip not found." })
            }
        }
    */
    const saveTrip = async () => {
        let start_date;
        let end_date;
        if (tripDates) {
            [start_date, end_date] = tripDates;
        }

        const tripData = {
            ...trip,
            start_date: dayjs(start_date).format('YYYY-MM-DD'),
            end_date: dayjs(end_date).format('YYYY-MM-DD'),
            is_template: 0
        };

        if (tripData && tripId) {
            axios.post(`/api/trip/update`, {
                trip: tripData,
                places: selectedPlaces,
                itineraries: itinerary
            })
                .then((res) => {
                    if (res.data.success) {
                        setSnackbar({
                            open: true,
                            severity: "success",
                            message: res.data.msg,
                            autoHideDuration: 5000
                        });
                        //  DO NOTHING ELSE
                    }
                })
                .catch((err) => {
                    setSnackbar({
                        open: true,
                        severity: "error",
                        message: err.response.data.msg,
                        autoHideDuration: 5000
                    });
                });
        } else {
            setSnackbar({
                open: true,
                severity: "error",
                message: "Trip not found."
            });
        }
    };

    useEffect(() => {
        selectedPlacesRef.current = selectedPlaces;
    }, [selectedPlaces]);

    useEffect(() => {
        setPlace("");
        setPlaces([]);
    }, [selectedPlaces, itinerary, activeDay, unassignedMedia]);

    function getMedia(rows) {
        const allMedia = rows.map((row) => {
            const resourceType =
                row.media_type === "video" ? "video" : "image";

            const fullUrl = row.url.startsWith("http")
                ? row.url
                : `https://res.cloudinary.com/${CLOUD_NAME}/${resourceType}/upload/${row.url}`;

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
            /*
                        const mergedItinerary = allMedia.forEach(media => {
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
            */

            const mergedItinerary = {};

            Object.entries(itineraries).forEach(([day, places]) => {
                mergedItinerary[day] = places.map(place => {
                    const relatedMedia = allMedia.filter(
                        m => m.place_id === place.place_id
                    );

                    return {
                        ...place,
                        media: relatedMedia
                    };
                });
            });

            //loadUnassinedMedia();
            setItinerary(mergedItinerary);
            setSelectedPlaces(mergedPlaces);

        } catch (err) {
            console.error("❌ Failed to load media:", err);
        }
    }

    // open uploader with different contexts
    const openTripUploader = () => {
        setUploadContext({ type: "trip" });
        setOpenUploadModal(true);
    };

    const openPlaceUploader = (index) => {
        setUploadContext({ type: "place", index });
        setOpenUploadModal(true);
    };

    const openItineraryUploader = (dateKey, index) => {
        setUploadContext({ type: "itinerary", dateKey, index });
        setOpenUploadModal(true);
    };

    // handle uploaded media
    const handleMediaUploaded = async (media) => {
        if (!uploadContext) {
            console.warn("No uploadContext – nothing to attach media to.");
            return;
        }

        const localMedia = {
            ...media,
            _localId: Date.now().toString() + Math.random(),
        };

        let ctx = uploadContext;

        // 1) Trip-level upload → try auto-assign
        if (ctx.type === "trip") {
            const candidates = [];

            selectedPlaces.forEach((p, i) => {
                candidates.push({
                    kind: "place",
                    index: i,
                    place: p,
                });
            });

            Object.entries(itinerary).forEach(([dateKey, dayArr]) => {
                dayArr.forEach((p, i) => {
                    candidates.push({
                        kind: "itinerary",
                        dateKey,
                        index: i,
                        place: p,
                    });
                });
            });

            if (candidates.length === 0) {
                setUnassignedMedia((prev) => [...prev, localMedia]);
                setSnackbar({
                    open: true,
                    severity: "info",
                    message: "No places added yet. Media saved into Unassigned.",
                    autoHideDuration: 5000,
                });
                return;
            }

            // no GPS → unassigned
            if (media.lat == null || media.lng == null) {
                setUnassignedMedia((prev) => [
                    ...prev,
                    { ...localMedia, unassignedReason: "NO_GPS", reverseAddress: null },
                ]);
                setSnackbar({
                    open: true,
                    severity: "info",
                    message:
                        "This media has no location data (no GPS in the file). It's been placed in “Unassigned Media” – you can link it to a stop manually.",
                    autoHideDuration: 8000,
                });
                return;
            }

            // has GPS → find closest
            let bestCandidate = null;
            let bestDist = Infinity;

            candidates.forEach((c) => {
                const p = c.place;
                if (!p.latitude || !p.longitude) return;

                const d = distanceKm(media.lat, media.lng, p.latitude, p.longitude);
                if (d < bestDist) {
                    bestDist = d;
                    bestCandidate = c;
                }
            });

            if (!bestCandidate || bestDist > MAX_LINK_DISTANCE_KM) {
                setUnassignedMedia((prev) => [
                    ...prev,
                    {
                        ...localMedia,
                        unassignedReason: "TOO_FAR",
                        closestName: bestCandidate?.place?.place_name || null,
                        distKm: bestDist,
                    },
                ]);
                setSnackbar({
                    open: true,
                    severity: "info",
                    message: bestCandidate
                        ? `We couldn't auto-link this media. Closest stop is ~${bestDist.toFixed(
                            1
                        )} km away (${bestCandidate.place.place_name}). 
        It’s been placed in “Unassigned Media” – open the ⚠ icon to link it manually.`
                        : "We couldn't match this media to any stop. It's been placed in “Unassigned Media” – open the ⚠ icon to link it manually.",
                    autoHideDuration: 8000,
                });
                return;
            }

            if (bestCandidate.kind === "place") {
                ctx = { type: "place", index: bestCandidate.index };
            } else {
                ctx = {
                    type: "itinerary",
                    dateKey: bestCandidate.dateKey,
                    index: bestCandidate.index,
                };
            }
        }

        // 2) context is now place / itinerary
        let targetPlace = null;
        let itineraryDateKey = null;
        let itineraryIndex = null;

        if (ctx.type === "place") {
            targetPlace = selectedPlaces[ctx.index] || null;
        } else if (ctx.type === "itinerary") {
            itineraryDateKey = ctx.dateKey;
            itineraryIndex = ctx.index;
            const dayArr = itinerary[itineraryDateKey] || [];
            targetPlace = dayArr[itineraryIndex] || null;
        }

        if (!targetPlace) {
            console.warn("No target place found for upload context:", ctx);
            return;
        }

        // 3) update front-end state
        if (ctx.type === "place") {
            setSelectedPlaces((prev) =>
                prev.map((p, i) =>
                    i === ctx.index
                        ? { ...p, media: [...(p.media || []), localMedia] }
                        : p
                )
            );
            addMediaToItineraryPlace(targetPlace, localMedia);
        }

        if (ctx.type === "itinerary") {
            setItinerary((prev) => {
                const copy = { ...prev };
                const list = copy[itineraryDateKey]
                    ? [...copy[itineraryDateKey]]
                    : [];
                if (!list[itineraryIndex]) return prev;

                const updatedPlace = {
                    ...list[itineraryIndex],
                    media: [...(list[itineraryIndex].media || []), localMedia],
                };
                list[itineraryIndex] = updatedPlace;
                copy[itineraryDateKey] = list;
                return copy;
            });
            addMediaToSelectedPlace(targetPlace, localMedia);
        }

        // 4) save to DB
        const fullUrl = media.url;
        const shortUrl = fullUrl.split("/upload/")[1] || fullUrl;
        const placeId = targetPlace.place_id;

        if (!currentUserId) {
            console.error("No currentUserId; uploading without user id.");
        }

        try {
            const res = await axios.post(
                "/api/multimedia/create",
                {
                    trip_id: tripId, // TODO
                    place_id: targetPlace.place_id,
                    user_id: currentUserId,
                    cloudinary_public_id: media.publicId,
                    url: shortUrl,
                    title: media.title,
                    media_type: media.mediaType,
                    place_name: targetPlace.place_name,
                    accuracy_m: media.accuracy ?? null,
                    lat: media.lat ?? null,
                    lng: media.lng ?? null,
                    created_at: media.createdAt || null,
                },
                { withCredentials: true }
            );
        } catch (err) {
            console.error(
                "Failed to save multimedia from PlanTrip:",
                err.response?.data || err.message
            );
            setSnackbar({
                open: true,
                severity: "error",
                message: "Failed to save media",
                autoHideDuration: 4000,
            });
        }
    };

    const handleAssignUnassigned = async (mediaItem, target) => {
        if (!target) return;

        const targetPlace =
            target.kind === "place"
                ? selectedPlaces[target.index]
                : (itinerary[target.dateKey] || [])[target.index];

        if (!targetPlace) {
            console.warn("No target place found for unassigned assignment:", target);
            return;
        }

        if (mediaItem.media_id) {
            axios.post(`/api/multimedia/update`, {
                media_id: mediaItem.media_id,
                place_id: targetPlace.place_id,
                place_name: targetPlace.place_name,
                lat: targetPlace.latitude,
                lng: targetPlace.longitude
            }).then((res) => {
                if (res.data.success) {
                    loadMedia(selectedPlaces, itinerary);
                    loadUnassinedMedia();

                }
            })
        } else {
            // 1) remove from unassigned list
            setUnassignedMedia((prev) =>
                prev.filter((m) => m._localId !== mediaItem._localId)
            );

            // 2) attach to front-end state
            if (target.kind === "place") {
                setSelectedPlaces((prev) =>
                    prev.map((p, i) =>
                        i === target.index
                            ? { ...p, media: [...(p.media || []), mediaItem] }
                            : p
                    )
                );
                addMediaToItineraryPlace(targetPlace, mediaItem);
            } else {
                setItinerary((prev) => {
                    const copy = { ...prev };
                    const list = copy[target.dateKey] ? [...copy[target.dateKey]] : [];
                    if (!list[target.index]) return prev;

                    const updatedPlace = {
                        ...list[target.index],
                        media: [...(list[target.index].media || []), mediaItem],
                    };
                    list[target.index] = updatedPlace;
                    copy[target.dateKey] = list;
                    return copy;
                });
                addMediaToSelectedPlace(targetPlace, mediaItem);
            }

            // 3) save to DB
            const fullUrl = mediaItem.url;
            const shortUrl = fullUrl.split("/upload/")[1] || fullUrl;

            if (!currentUserId) {
                console.error("No currentUserId when assigning unassigned media.");
            }

            try {
                const res = await axios.post(
                    "/api/multimedia/create",
                    {
                        trip_id: tripId, // TODO
                        place_id: targetPlace.place_id,
                        user_id: currentUserId,
                        cloudinary_public_id: mediaItem.publicId ?? mediaItem.cloudinary_public_id,
                        url: shortUrl,
                        title: mediaItem.title,
                        media_type: mediaItem.mediaType ?? mediaItem.media_type,
                        place_name: targetPlace.place_name,
                        accuracy_m: mediaItem.accuracy ?? null,
                        lat: mediaItem.lat ?? null,
                        lng: mediaItem.lng ?? null,
                        created_at: mediaItem.createdAt || null,
                    },
                    { withCredentials: true }
                );

                setSnackbar({
                    open: true,
                    severity: "success",
                    message: `Media assigned to ${targetPlace.place_name}.`,
                    autoHideDuration: 4000,
                });
            } catch (err) {
                console.error(
                    "Failed to save assigned unassigned media:",
                    err.response?.data || err.message
                );
                setSnackbar({
                    open: true,
                    severity: "error",
                    message: "Failed to save assigned media",
                    autoHideDuration: 4000,
                });
            }
        }
    };

    const handleUnassignedPlaces = async (mediaItem) => {
        if (mediaItem.media_id) return;
        const fullUrl = mediaItem.url;
        const shortUrl = fullUrl.split("/upload/")[1] || fullUrl;

        if (!currentUserId) {
            console.error("No currentUserId when assigning unassigned media.");
        }

        try {
            await axios.post("/api/multimedia/create",
                {
                    trip_id: tripId, // TODO
                    place_id: null,
                    user_id: currentUserId,
                    cloudinary_public_id: mediaItem.publicId,
                    url: shortUrl,
                    title: mediaItem.title,
                    media_type: mediaItem.mediaType,
                    place_name: null,
                    accuracy_m: mediaItem.accuracy ?? null,
                    lat: mediaItem.lat ?? null,
                    lng: mediaItem.lng ?? null,
                    created_at: mediaItem.createdAt || null,
                    address: mediaItem.placeName
                },
                { withCredentials: true }
            );
            loadUnassinedMedia();
        } catch (err) {
            console.error("Failed to create unassigned media:", err.response?.data || err.message);
            setSnackbar({ open: true, severity: "error", message: "Failed to create unassigned media", autoHideDuration: 4000 });
        }
    }

    const handleDeleteUnassigned = async () => {
        if (!unassignedSelection.length) return;

        const localIdsToRemove = [...unassignedSelection];

        try {
            const toDelete = unassignedMedia.filter((m) =>
                localIdsToRemove.includes(m._localId)
            );

            for (const m of toDelete) {
                const publicId = m.cloudinary_public_id;
                if (publicId) {
                    await axios.delete(`/api/multimedia/delete/${publicId}`, {
                        withCredentials: true,
                    });
                }
            }

            setUnassignedMedia((prev) =>
                prev.filter((m) => !localIdsToRemove.includes(m._localId))
            );
            setUnassignedSelection([]);

            setSnackbar({
                open: true,
                severity: "success",
                message: "Unassigned media deleted.",
                autoHideDuration: 3000,
            });
        } catch (err) {
            console.error(
                "Failed to delete unassigned media:",
                err.response?.data || err.message
            );
            setSnackbar({
                open: true,
                severity: "error",
                message: "Failed to delete unassigned media.",
                autoHideDuration: 4000,
            });
        }
    };

    const loadUnassinedMedia = () => {
        axios.get(`/api/multimedia/unassigned/${tripId}`)
            .then(async (res) => {
                if (res.data.success) {
                    const media = await getMedia(res.data.data);
                    setUnassignedMedia(media);
                }
            }).catch((err) => {
                console.error(err.response.res.data.msg);
            })
    }

    if (loadingPage) return <Loading />

    return (
        <div className="plan-main">
            <Snackbar
                open={snackbar.open}
                message={snackbar.message}
                severity={snackbar.severity}
                onClose={handleCloseSnackbar}
                autoHideDuration={snackbar.autoHideDuration}
            />
            {isShareModalOpen && (
                <div className="share-modal-overlay" onClick={() => setIsShareModalOpen(false)}>
                    <div className="share-modal-container" onClick={(e) => e.stopPropagation()}>
                        <button className="close-x" onClick={() => setIsShareModalOpen(false)}>×</button>

                        <h2 className="share-title">Invite tripmates</h2>

                        <div className="permission-toggle-bar">
                            <button
                                className={sharePermission === 'edit' ? 'active' : ''}
                                onClick={() => setSharePermission('edit')}
                            >
                                Can edit
                            </button>
                            <button
                                className={sharePermission === 'view' ? 'active' : ''}
                                onClick={() => setSharePermission('view')}
                            >
                                View only
                            </button>
                        </div>

                        <div className="link-input-group">
                            <div className="link-field">
                                <i className="fa fa-link"></i>
                                <input
                                    type="text"
                                    readOnly
                                    value={`http://localhost:3000/trip/view/${id}`}
                                />
                            </div>
                            <button className="copy-link-btn" onClick={() => {
                                navigator.clipboard.writeText(`http://localhost:3000/trip/view/${id}`);
                                alert("Link copied!");
                            }}>
                                Copy link
                            </button>
                        </div>

                        <div className="email-input-field">
                            <i className="fa fa-envelope-o"></i>
                            <input type="email" placeholder="Invite by email or user" />
                        </div>
                    </div>
                </div>
            )}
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
                    <div className="button-container">
                        <button
                            className="action-button blue"
                            onClick={() => setIsShareModalOpen(true)}
                        >
                            <i className="fa fa-share"></i> Share
                        </button>
                        <Tooltip
                            title="Save to your template library for easy duplication."
                            arrow
                        >
                            <button className="text-button">Save as Template</button>
                        </Tooltip>
                        <button className="action-button blue" onClick={saveTrip}>Save</button>



                        {/* Unassigned media icon */}
                        {unassignedMedia.length > 0 && (
                            <Tooltip
                                title={`Unassigned media (${unassignedMedia.length}) – too far or no location`}
                                arrow
                            >
                                <div
                                    style={{
                                        position: "relative",
                                        marginRight: "8px",
                                        cursor: "pointer",
                                    }}
                                    onClick={() => setShowUnassignedModal(true)}
                                >
                                    <MdBrokenImage size={24} />
                                    <span
                                        style={{
                                            position: "absolute",
                                            top: -4,
                                            right: -6,
                                            background: "#ef4444",
                                            color: "white",
                                            borderRadius: "999px",
                                            padding: "0 5px",
                                            fontSize: "0.7rem",
                                            lineHeight: "1.2",
                                        }}
                                    >
                                        {unassignedMedia.length}
                                    </span>
                                </div>
                            </Tooltip>
                        )}

                        <Tooltip title="Upload multimedia." arrow>
                            <MdCameraAlt
                                className="camera-button"
                                onClick={openTripUploader}
                                style={{ cursor: "pointer" }}
                            />
                        </Tooltip>
                    </div>
                </div>
                <div
                    className="top-image"
                    style={{ backgroundImage: `url(${headerImage})` }}
                ></div>
                <div className="header">
                    <input className="trip-title-input" value={trip.title} onChange={(value) => handleChangeTrip("title", value)} />
                    <DatePicker.RangePicker
                        style={{ width: "210px" }}
                        value={tripDates}
                        onChange={(val) => handleDateChange(val)}
                        placeholder={["DD-MMM", "DD-MMM"]}
                        format="DD-MMM"
                    />
                </div>
                <div className="content">
                    <div className="content-section explore">
                        <h4 className="section-header">Explore</h4>
                        <ImageCarouselSlide content={exploreContent} />
                    </div>
                    <div className="content-section notes">
                        <h4 className="section-header">Notes</h4>
                        <textarea
                            rows={3}
                            placeholder="Write anything here: how to get around, tips or tricks"
                        />
                    </div>
                    <div className="space">
                        <div className="line"></div>
                    </div>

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
                                                    <div className="image-overlay" onClick={() => openPlaceUploader(index)}>
                                                        <MdEdit />
                                                        Upload Photo
                                                    </div>
                                                </div>
                                                <div className="delete-place">
                                                    <MdDeleteOutline className="delete-icon" onClick={() => removePlace(index)} />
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
                                <input className="search-places" placeholder="Add a Place" ref={placesInputRef} />
                                {/* testing */}
                                {/* <Autocomplete
                                    fullWidth
                                    inputValue={place}
                                    onInputChange={(event, newInputValue, reason) => {
                                        if (reason === "input") {
                                            setPlace(newInputValue);
                                            filterPlace(newInputValue);
                                        } else if (reason === "clear") {
                                            setPlace("");
                                        }
                                    }}
                                    onChange={(event, newValue) => {
                                        if (newValue) {
                                            addPlace(newValue);
                                            setPlace("");
                                        }
                                    }}
                                    autoHighlight
                                    options={places}
                                    getOptionLabel={(option) => option.place_name + ', ' + option.country || ""}
                                    renderInput={(params) => (
                                        <TextField
                                            {...params}
                                            variant="outlined"
                                            label="Add a place"
                                            value={place}
                                        />
                                    )}
                                /> */}
                            </div>
                        </div>
                    </div>

                    <div className="space place">
                        <div className="line"></div>
                    </div>

                    <div className="content-section itinerary">
                        <div className="itinerary-section">
                            <div style={{ textAlign: 'right' }}>
                                <h4 className="section-header">
                                    Itinerary
                                    <div className="date-picker">
                                        <DatePicker.RangePicker
                                            style={{ width: "210px" }}
                                            value={tripDates}
                                            onChange={(val) => handleDateChange(val)}
                                            placeholder={['DD-MMM', 'DD-MMM']}
                                            format="DD-MMM"
                                        />
                                    </div>
                                </h4>
                            </div>
                            {tripDays.length > 0 ?
                                tripDays?.map((datekey, i) => {
                                    const date = dayjs(datekey);
                                    // let datekey;
                                    // if (date) {
                                    //     datekey.format('')
                                    // }
                                    // const date = date.format('YYYY-MM-DD')
                                    return (
                                        <div key={date.format("YYYY-MM-DD")} className="itinerary-container">
                                            <div className="itinerary-header">
                                                <h4>{date.format("dddd, MMMM Do")} (Day {i + 1})</h4>
                                                <div className="itinerary-subheader">
                                                    <input className="subheader" placeholder="Add subheading" />
                                                    <button className="text-button" onClick={() => optimizeRoute(date.format("YYYY-MM-DD"), itinerary[date.format("YYYY-MM-DD")])}>
                                                        Optimize Route <FaRoute />
                                                    </button>
                                                </div>
                                            </div>

                                            {itinerary[date.format("YYYY-MM-DD")]?.map((item, index) => (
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
                                                            <div
                                                                className="image-overlay"
                                                                onClick={() =>
                                                                    openItineraryUploader(
                                                                        date.format("YYYY-MM-DD"),
                                                                        index
                                                                    )
                                                                }
                                                            >
                                                                <MdEdit />
                                                                Upload Photo
                                                            </div>
                                                        </div>
                                                        <div className="delete-place">
                                                            <MdDeleteOutline
                                                                className="delete-icon"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    removeItineraryPlace(date, index);
                                                                }}
                                                            />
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
                                                                                const newPlaces = [
                                                                                    ...selectedPlaces,
                                                                                    { ...item, place_order: newIndex + 1, media: item.media || [] }
                                                                                ];
                                                                                setSelectedPlaces(newPlaces);
                                                                            }
                                                                            /*
                                                                            if (placeIdx === -1) {
                                                                                const newIndex = selectedPlaces.length;
                                                                                setSelectedPlaces([
                                                                                ...selectedPlaces,
                                                                                { ...item, place_order: newIndex + 1 },
                                                                                ]);
                                                                                placeIdx = newIndex;
                                                                            }
                                                                            */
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
                                            <input className="search-places" placeholder="Add a Place" ref={(el) => itineraryInputRefs.current[date.format("YYYY-MM-DD")] = el} />
                                            {/* testing */}
                                            {/* <Autocomplete
                                                fullWidth
                                                className="place-input"
                                                inputValue={inputValues[date.format("YYYY-MM-DD")] || ""}
                                                onInputChange={(event, newInputValue, reason) => {
                                                    const key = date.format("YYYY-MM-DD");

                                                    if (reason === "input") {
                                                        setInputValues(prev => ({ ...prev, [key]: newInputValue }));
                                                        filterPlace(newInputValue);
                                                    } else if (reason === "clear") {
                                                        setInputValues(prev => ({ ...prev, [key]: "" }));
                                                    }
                                                }}
                                                onChange={(event, newValue) => {
                                                    const key = date.format("YYYY-MM-DD");
                                                    if (newValue) {
                                                        addItineraryPlace(key, newValue);
                                                        setInputValues(prev => ({ ...prev, [key]: "" }));
                                                    }
                                                }}
                                                autoHighlight
                                                options={places}
                                                getOptionLabel={(option) =>
                                                    option.place_name + ", " + option.country || ""
                                                }
                                                renderInput={(params) => (
                                                    <TextField
                                                        {...params}
                                                        variant="outlined"
                                                        label="Add a place"
                                                    />
                                                )}
                                            /> */}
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

                    <div className="side-banner-footer">
                        Need help or have suggestions? <br />
                        Get in touch with the Tripmate Team at <a href="mailto:tripmatefyp@gmail.com">tripmatefyp@gmail.com</a>
                    </div>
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


            {/* Global multimedia upload modal */}
            <Modal
                open={openUploadModal}
                onClose={() => setOpenUploadModal(false)}
            >
                <div
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: "0.75rem",
                    }}
                >
                    <h2 style={{ margin: 0 }}>Upload Photos / Videos</h2>
                    <button
                        onClick={() => setOpenUploadModal(false)}
                        style={{
                            border: "none",
                            background: "transparent",
                            fontSize: "1.2rem",
                            cursor: "pointer",
                        }}
                    >
                        ✕
                    </button>
                </div>
                <CloudinaryUploader
                    onMediaUploaded={handleMediaUploaded}
                    onAllDone={() => setOpenUploadModal(false)}
                />
            </Modal>

            {/* UNASSIGNED MEDIA MODAL */}
            <Modal
                open={showUnassignedModal}
                onClose={() => setShowUnassignedModal(false)}
            >
                <div
                    style={{
                        width: "100%",            // full width of overlay minus its padding
                        maxWidth: 960,            //  cap the card width
                        maxHeight: "80vh",
                        margin: "0 auto",         // center it
                        boxSizing: "border-box",  // include padding in width calc
                        background: "white",
                        borderRadius: 16,
                        padding: "1.25rem 1.5rem",
                        boxShadow: "0 18px 45px rgba(15,23,42,0.35)",
                        display: "flex",
                        flexDirection: "column",
                        gap: "0.75rem",
                        overflow: "hidden",
                    }}
                >
                    {/* Header row */}
                    <div
                        style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            marginBottom: "0.25rem",
                        }}
                    >
                        <h2 style={{ margin: 0 }}>Unassigned Media</h2>
                        <button
                            onClick={() => setShowUnassignedModal(false)}
                            style={{
                                border: "none",
                                background: "transparent",
                                fontSize: "1.35rem",
                                cursor: "pointer",
                                lineHeight: 1,
                            }}
                        >
                            ✕
                        </button>
                    </div>

                    {/* Subtext */}
                    <p
                        style={{
                            fontSize: "0.85rem",
                            color: "#6b7280",
                            marginTop: 0,
                        }}
                    >
                        These photos/videos were too far from any stop, or had no
                        location. They are saved here but not linked to your itinerary.
                    </p>

                    {/* Bulk toolbar */}
                    {unassignedMedia.length > 0 && uniqueAssignTargets.length > 0 && (
                        <div
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "0.5rem",
                                fontSize: "0.8rem",
                                flexWrap: "wrap",
                                padding: "0.5rem 0.75rem",
                                borderRadius: 999,
                                background: "#f9fafb",
                            }}
                        >
                            <span>
                                Selected: <strong>{unassignedSelection.length}</strong>
                            </span>

                            <button
                                onClick={() => setUnassignedSelection([])}
                                disabled={!unassignedSelection.length}
                                style={{
                                    padding: "0.25rem 0.7rem",
                                    borderRadius: 999,
                                    border: "1px solid #d1d5db",
                                    background: "#ffffff",
                                    fontSize: "0.8rem",
                                    cursor: unassignedSelection.length
                                        ? "pointer"
                                        : "default",
                                }}
                            >
                                Clear
                            </button>

                            <button
                                onClick={handleDeleteUnassigned}
                                disabled={!unassignedSelection.length}
                                style={{
                                    padding: "0.25rem 0.75rem",
                                    borderRadius: 999,
                                    border: "none",
                                    background: unassignedSelection.length
                                        ? "#ef4444"
                                        : "#fecaca",
                                    color: "white",
                                    fontSize: "0.8rem",
                                    fontWeight: 600,
                                    cursor: unassignedSelection.length
                                        ? "pointer"
                                        : "default",
                                }}
                            >
                                Delete selected
                            </button>

                            <select
                                id="bulk-assign-target"
                                defaultValue=""
                                style={{
                                    fontSize: "0.8rem",
                                    padding: "0.25rem 0.35rem",
                                    borderRadius: 999,
                                    border: "1px solid #d1d5db",
                                    minWidth: 180,
                                    background: "white",
                                }}
                            >
                                <option value="">Assign selected to...</option>
                                {uniqueAssignTargets.map((t, idx) => (
                                    <option
                                        key={`${t.kind}-${t.index}-${idx}`}
                                        value={idx}
                                    >
                                        {t.label}
                                    </option>
                                ))}
                            </select>

                            <button
                                onClick={() => {
                                    const selectEl =
                                        document.getElementById("bulk-assign-target");
                                    if (!selectEl) return;
                                    const idx = Number(selectEl.value);
                                    if (Number.isNaN(idx)) return;
                                    const target = uniqueAssignTargets[idx];

                                    unassignedMedia
                                        .filter((m) =>
                                            unassignedSelection.includes(m._localId)
                                        )
                                        .forEach((m) => {
                                            handleAssignUnassigned(m, target);
                                        });

                                    setUnassignedSelection([]);
                                    selectEl.value = "";
                                }}
                                disabled={
                                    !unassignedSelection.length ||
                                    !uniqueAssignTargets.length
                                }
                                style={{
                                    padding: "0.3rem 0.75rem",
                                    borderRadius: 999,
                                    border: "none",
                                    background:
                                        unassignedSelection.length &&
                                            uniqueAssignTargets.length
                                            ? "#2563eb"
                                            : "#bfdbfe",
                                    color: "white",
                                    fontSize: "0.8rem",
                                    fontWeight: 600,
                                    cursor:
                                        unassignedSelection.length &&
                                            uniqueAssignTargets.length
                                            ? "pointer"
                                            : "default",
                                }}
                            >
                                Assign
                            </button>
                        </div>
                    )}

                    {/* Main grid area – scrolls vertically */}
                    <div
                        style={{
                            marginTop: "0.5rem",
                            flex: 1,
                            overflowY: "auto",
                            overflowX: "hidden",
                            paddingRight: "0.25rem",
                        }}
                    >
                        {unassignedMedia.length === 0 ? (
                            <p style={{ fontSize: "0.85rem" }}>No unassigned media.</p>
                        ) : (
                            <div
                                style={{
                                    display: "grid",
                                    gridTemplateColumns:
                                        "repeat(auto-fill, minmax(180px, 1fr))",
                                    gap: "0.75rem",
                                    marginTop: "0.75rem",
                                }}
                            >
                                {unassignedMedia.map((m) => (
                                    <div
                                        key={m.publicId}
                                        style={{
                                            position: "relative",
                                            borderRadius: 10,
                                            overflow: "hidden",
                                            border: "1px solid #e5e7eb",
                                            background: "#f9fafb",
                                            display: "flex",
                                            flexDirection: "column",
                                            justifyContent: "space-between",
                                        }}
                                    >
                                        {/* selection checkbox */}
                                        <button
                                            onClick={() => {
                                                setUnassignedSelection((prev) =>
                                                    prev.includes(m._localId)
                                                        ? prev.filter((id) => id !== m._localId)
                                                        : [...prev, m._localId]
                                                );
                                            }}
                                            style={{
                                                position: "absolute",
                                                top: 6,
                                                left: 6,
                                                width: 20,
                                                height: 20,
                                                borderRadius: 999,
                                                border: "2px solid white",
                                                background: unassignedSelection.includes(
                                                    m._localId
                                                )
                                                    ? "#2563eb"
                                                    : "rgba(15,23,42,0.55)",
                                                color: "white",
                                                fontSize: 12,
                                                lineHeight: "14px",
                                                textAlign: "center",
                                                cursor: "pointer",
                                            }}
                                            title={
                                                unassignedSelection.includes(m._localId)
                                                    ? "Unselect this media"
                                                    : "Select this media"
                                            }
                                        >
                                            {unassignedSelection.includes(m._localId)
                                                ? "✓"
                                                : ""}
                                        </button>

                                        {(m.media_type === "video" || m.mediaType === "video") ? (
                                            <video
                                                src={m.url}
                                                style={{
                                                    width: "100%",
                                                    height: 130,
                                                    objectFit: "cover",
                                                }}
                                                muted
                                                onClick={() => setLightboxMedia(m)}
                                            />
                                        ) : (
                                            <img
                                                src={m.url}
                                                alt={m.title}
                                                style={{
                                                    width: "100%",
                                                    height: 130,
                                                    objectFit: "cover",
                                                    cursor: "pointer",
                                                }}
                                                onClick={() => setLightboxMedia(m)}
                                            />
                                        )}

                                        {/* title */}
                                        <div
                                            style={{
                                                padding: "0.3rem 0.45rem",
                                                fontSize: "0.75rem",
                                                whiteSpace: "nowrap",
                                                overflow: "hidden",
                                                textOverflow: "ellipsis",
                                            }}
                                        >
                                            {m.title || "Untitled media"}
                                        </div>

                                        {/* geotag info */}
                                        <div
                                            style={{
                                                padding: "0 0.45rem 0.3rem",
                                                fontSize: "0.7rem",
                                                color: "#6b7280",
                                                minHeight: "2.2em",
                                            }}
                                        >
                                            {m.locationName || m.placeName || m.closestName || m.reverseAddress || m.address ? (
                                                <>
                                                    <b>Location:</b>{" "}
                                                    {
                                                        // prefer a short, human-friendly name
                                                        m.locationName ||
                                                        m.placeName ||
                                                        m.closestName ||
                                                        // if only full reverseAddress exists, just use it
                                                        m.address ||
                                                        m.reverseAddress
                                                    }

                                                    {m.unassignedReason === "TOO_FAR" &&
                                                        m.closestName &&
                                                        m.distKm && (
                                                            <>
                                                                <br />
                                                                Too far from <b>{m.closestName}</b> (~{m.distKm.toFixed(1)} km)
                                                            </>
                                                        )}
                                                </>
                                            ) : (
                                                <>
                                                    <b>No location info found</b>.
                                                    <br />
                                                    Please choose a stop manually.
                                                </>
                                            )}
                                        </div>

                                        {/* assign dropdown */}
                                        <div
                                            style={{
                                                padding: "0.3rem 0.45rem 0.5rem",
                                                display: "flex",
                                                flexDirection: "column",
                                                gap: "0.25rem",
                                            }}
                                        >
                                            {uniqueAssignTargets.length === 0 ? (
                                                <span
                                                    style={{
                                                        fontSize: "0.7rem",
                                                        color: "#6b7280",
                                                    }}
                                                >
                                                    No stops yet. Add places or itinerary to
                                                    assign this media.
                                                </span>
                                            ) : (
                                                <>
                                                    <label
                                                        style={{
                                                            fontSize: "0.7rem",
                                                            color: "#6b7280",
                                                            marginBottom: 2,
                                                        }}
                                                    >
                                                        Assign to a stop:
                                                    </label>
                                                    <select
                                                        defaultValue=""
                                                        style={{
                                                            width: "100%",
                                                            fontSize: "0.75rem",
                                                            padding: "0.25rem 0.35rem",
                                                            borderRadius: 6,
                                                            border: "1px solid #d1d5db",
                                                        }}
                                                        onChange={(e) => {
                                                            const idx = Number(e.target.value);
                                                            if (Number.isNaN(idx)) return;
                                                            const target = uniqueAssignTargets[idx];
                                                            handleAssignUnassigned(m, target);
                                                        }}
                                                    >
                                                        <option value="">Select...</option>
                                                        {uniqueAssignTargets.map((t, idx) => (
                                                            <option
                                                                key={`${t.kind}-${t.index}-${idx}`}
                                                                value={idx}
                                                            >
                                                                {t.label}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </Modal>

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
                                const allSelectedInGallery =
                                    galleryPlace.media.length > 0 &&
                                    gallerySelection.length === galleryPlace.media.length;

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
                                                    {gallerySelection.length > 0 && (
                                                        <span
                                                            style={{
                                                                marginLeft: 8,
                                                                color: "#2563eb",
                                                            }}
                                                        >
                                                            • {gallerySelection.length} selected
                                                        </span>
                                                    )}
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
                                                    onClick={() => {
                                                        if (allSelectedInGallery) {
                                                            setGallerySelection([]);
                                                        } else {
                                                            setGallerySelection(
                                                                galleryPlace.media.map((m) => m._localId)
                                                            );
                                                        }
                                                    }}
                                                    style={{
                                                        padding: "0.25rem 0.7rem",
                                                        borderRadius: 999,
                                                        border: "1px solid #d1d5db",
                                                        background: "#f9fafb",
                                                        fontSize: "0.8rem",
                                                        cursor: "pointer",
                                                    }}
                                                >
                                                    {allSelectedInGallery
                                                        ? "Clear selection"
                                                        : "Select all"}
                                                </button>

                                                <button
                                                    onClick={async () => {
                                                        if (!gallerySelection.length) return;
                                                        const place =
                                                            selectedPlaces[galleryPlaceIndex];
                                                        if (!place) return;

                                                        const localIdsToRemove = [
                                                            ...gallerySelection,
                                                        ];

                                                        try {
                                                            const mediaToDelete = place.media.filter(
                                                                (m) =>
                                                                    localIdsToRemove.includes(m._localId)
                                                            );

                                                            for (const m of mediaToDelete) {
                                                                const publicId = m.cloudinary_public_id;
                                                                if (publicId) {
                                                                    await axios.delete(`/api/multimedia/delete/${publicId}`, { withCredentials: true });
                                                                }
                                                            }

                                                            setSelectedPlaces((prev) =>
                                                                prev.map((p, idx) =>
                                                                    idx === galleryPlaceIndex
                                                                        ? stripMediaFromPlace(
                                                                            p,
                                                                            localIdsToRemove
                                                                        )
                                                                        : p
                                                                )
                                                            );

                                                            setItinerary((prev) => {
                                                                const copy = { ...prev };
                                                                Object.keys(copy).forEach((dateKey) => {
                                                                    copy[dateKey] = copy[dateKey].map((p) =>
                                                                        isSamePlace(p, place)
                                                                            ? stripMediaFromPlace(
                                                                                p,
                                                                                localIdsToRemove
                                                                            )
                                                                            : p
                                                                    );
                                                                });
                                                                return copy;
                                                            });

                                                            setGallerySelection([]);

                                                            setSnackbar({
                                                                open: true,
                                                                severity: "success",
                                                                message: "Media deleted.",
                                                                autoHideDuration: 3000,
                                                            });
                                                        } catch (err) {
                                                            console.error(
                                                                "Failed to delete media:",
                                                                err.response?.data || err.message
                                                            );
                                                            setSnackbar({
                                                                open: true,
                                                                severity: "error",
                                                                message: "Failed to delete media.",
                                                                autoHideDuration: 4000,
                                                            });
                                                        }
                                                    }}
                                                    disabled={!gallerySelection.length}
                                                    style={{
                                                        padding: "0.25rem 0.7rem",
                                                        borderRadius: 999,
                                                        border: "none",
                                                        background: gallerySelection.length
                                                            ? "#ef4444"
                                                            : "#fecaca",
                                                        color: "white",
                                                        fontSize: "0.8rem",
                                                        fontWeight: 600,
                                                        cursor: gallerySelection.length
                                                            ? "pointer"
                                                            : "default",
                                                    }}
                                                >
                                                    Delete selected
                                                </button>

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
                                    const isSelected = gallerySelection.includes(m._localId);
                                    return (
                                        <div
                                            key={m._localId}
                                            style={{
                                                position: "relative",
                                                borderRadius: 10,
                                                overflow: "hidden",
                                                border: isSelected
                                                    ? "2px solid #2563eb"
                                                    : "1px solid #e5e7eb",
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

                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    toggleGallerySelect(m._localId);
                                                }}
                                                style={{
                                                    position: "absolute",
                                                    top: 4,
                                                    left: 4,
                                                    width: 22,
                                                    height: 22,
                                                    borderRadius: 999,
                                                    border: "2px solid white",
                                                    background: isSelected
                                                        ? "#2563eb"
                                                        : "rgba(15,23,42,0.55)",
                                                    color: "white",
                                                    fontSize: 13,
                                                    lineHeight: "18px",
                                                    textAlign: "center",
                                                    cursor: "pointer",
                                                }}
                                                title={
                                                    isSelected
                                                        ? "Unselect this item"
                                                        : "Select this item"
                                                }
                                            >
                                                {isSelected ? "✓" : ""}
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