import { useState, useRef } from "react";
import Webcam from "react-webcam";
import exifr from "exifr"; // for reading EXIF GPS

// Cloudinary environment
const CLOUD_NAME = process.env.REACT_APP_CLOUD_NAME;
const UPLOAD_PRESET = "tripmate_unsigned";



//============Geocoding Utilities (Search place → lat/lng)==========//
// Simple geocoder using OpenStreetMap Nominatim
const geocodePlace = async (query) => {
    const url =
        "https://nominatim.openstreetmap.org/search?" +
        new URLSearchParams({
            q: query,
            format: "json",
            limit: 5,
        }).toString();

    const res = await fetch(url, {
        headers: {
            "User-Agent": "TripMate-FYP/1.0",
        },
    });

    if (!res.ok) throw new Error("Geocoding failed");

    // Convert Nominatim results into a cleaner format
    const data = await res.json();
    return data.map((item) => ({
        label: item.display_name,
        lat: parseFloat(item.lat),
        lng: parseFloat(item.lon),
    }));
};

//===============Reverse Geocoding (lat/lng → readable address)==============//
const reverseGeocode = async (lat, lng) => {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`;

    const res = await fetch(url, {
        headers: {
            "User-Agent": "TripMate-FYP/1.0 (youremail@example.com)",
            Accept: "application/json",
        },
    });

    if (!res.ok) throw new Error("Reverse geocode failed");
    const data = await res.json();
    return data;

};

//=========================Utility Helpers========================//
const isTooImprecise = (accuracy) => {
    return accuracy && accuracy > 1000; // > 1000 m = 1 km
};

const getShortPlaceName = (data) => {
    if (!data || !data.address) return data?.display_name || "";

    const {
        road,
        house_number,
        neighbourhood,
        suburb,
        city,
        town,
        village,
        country,
        postcode,
    } = data.address;

    const parts = [];
    if (house_number) parts.push(house_number);
    if (road) parts.push(road);
    if (neighbourhood) parts.push(neighbourhood);
    if (suburb) parts.push(suburb);
    if (city || town || village) parts.push(city || town || village);
    if (postcode) parts.push(postcode);
    if (country) parts.push(country);
    return parts.join(", ");
};

//============================Main Component: CloudinaryUploader==============================//
export default function CloudinaryUploader({ onMediaUploaded, onAllDone, tripId, placeId }) {
    // Callbacks passed from parent (e.g. map page) to receive uploaded media
    const notifyParent = onMediaUploaded || (() => { });
    const notifyAllDone = onAllDone || (() => { });

    // Media list & batch actions state
    const [mediaItems, setMediaItems] = useState([]); // All pending items (photos/videos) in the grid
    const [isBatchUploading, setIsBatchUploading] = useState(false); // "Uploading..." state for bulk upload
    const [isBatchDeleting, setIsBatchDeleting] = useState(false); // "Deleting..." state for bulk delete

    // Camera / recording UI state
    const [showCamera, setShowCamera] = useState(false);
    const [isRecording, setIsRecording] = useState(false);
    const [recordTime, setRecordTime] = useState(0);
    const [previewItem, setPreviewItem] = useState(null);

    // Refs for camera & recording handling
    const webcamRef = useRef(null);
    const mediaRecorderRef = useRef(null);
    const recordedChunksRef = useRef([]);
    const timerRef = useRef(null);
    const recordingLocationRef = useRef(null);

    // Converts recording time in seconds into mm:ss format for UI display.
    const formatTime = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return (
            mins.toString().padStart(2, "0") +
            ":" +
            secs.toString().padStart(2, "0")
        );
    };

    //=========================Get Current Location (Browser Geolocation)=================//
    const getCurrentLocation = () =>
        new Promise((resolve, reject) => {
            if (!navigator.geolocation) {
                reject(new Error("Geolocation is not supported by this browser."));
                return;
            }

            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    resolve({
                        lat: pos.coords.latitude,
                        lng: pos.coords.longitude,
                        accuracy: pos.coords.accuracy,
                    });
                },
                (err) => {
                    reject(err);
                },
                {
                    enableHighAccuracy: true,
                    timeout: 10000,
                }
            );
        });

    const getCurrentLocationWithLabel = async () => {
        const geo = await getCurrentLocation();
        let placeName = "";

        if (!isTooImprecise(geo.accuracy)) {
            try {
                const data = await reverseGeocode(geo.lat, geo.lng);
                placeName = getShortPlaceName(data);
            } catch (e) {
                console.warn("Reverse geocode failed, using generic label", e);
            }
        }

        return {
            ...geo,
            placeName,
            locationSource: "gps",
        };
    };

    //===========================EXIF GPS Extraction (from uploaded photo files)===========//
    const tryExtractExifLocation = async (file, id) => {
        try {
            const gps = await exifr.gps(file);

            if (gps && gps.latitude && gps.longitude) {
                let placeName = "";
                try {
                    const geo = await reverseGeocode(gps.latitude, gps.longitude);
                    placeName = getShortPlaceName(geo);
                } catch (e) {
                    console.warn("Reverse geocode failed:", e);
                }

                setMediaItems((prev) =>
                    prev.map((item) =>
                        item.id === id
                            ? {
                                ...item,
                                lat: gps.latitude,
                                lng: gps.longitude,
                                placeName,
                                locationSource: "photo",
                            }
                            : item
                    )
                );
            }
        } catch (err) {
            console.error("Error reading EXIF GPS:", err);
        }
    };

    //========================Create Local Media Item (Before Upload)========================//
    const addFileAsItem = (file, initialLocation = {}) => {
        const id = Date.now().toString() + Math.random();
        const {
            lat = null,
            lng = null,
            accuracy = null,
            placeName = "",
            locationSource = "",
        } = initialLocation;

        const newItem = {
            id,
            file,
            preview: URL.createObjectURL(file), // Local preview for the grid
            uploadedUrl: "",
            publicId: null,
            uploading: false,
            deleting: false,

            title: file.name.replace(/\.[^/.]+$/, ""), // File name without extension
            editingTitle: false,

            lat,
            lng,
            accuracy,
            locating: false,

            selected: false, // For batch actions

            placeName,
            locationSource,

            showSearch: false, // Toggle manual location search panel
            searchQuery: "",
            searchResults: [],
            searching: false,
        };

        setMediaItems((prev) => [...prev, newItem]);

        // If no location yet, try to extract GPS from EXIF metadata
        if (!lat && !lng) {
            tryExtractExifLocation(file, id);
        }
    };

    //==============// If no location yet, try to extract GPS from EXIF metadata===================//
    // Turns on "editing mode" for the selected media item
    const handleStartEditTitle = (id) => {
        setMediaItems((prev) =>
            prev.map((item) =>
                item.id === id ? { ...item, editingTitle: true } : item
            )
        );
    };

    //Updates the title text in local state while user type
    const handleTitleChange = (id, value) => {
        setMediaItems((prev) =>
            prev.map((item) =>
                item.id === id ? { ...item, title: value } : item
            )
        );
    };

    const handleSaveTitle = async (id) => {
        const item = mediaItems.find((m) => m.id === id);
        if (!item) return;

        const newTitle = item.title.trim();
        if (!newTitle) {
            alert("Title cannot be empty.");
            return;
        }

        if (item.publicId) {
            const updated = await updateTitleOnCloudinary(item.publicId, newTitle);
            if (!updated) return;

            setMediaItems((prev) =>
                prev.map((m) =>
                    m.id === id
                        ? {
                            ...m,
                            title: newTitle,
                            publicId: updated.publicId,
                            uploadedUrl: updated.secureUrl || m.uploadedUrl,
                            editingTitle: false,
                        }
                        : m
                )
            );
            alert("Title updated in cloud!");
        } else {
            setMediaItems((prev) =>
                prev.map((m) =>
                    m.id === id ? { ...m, title: newTitle, editingTitle: false } : m
                )
            );
        }
    };

    //=====================Attach Location via "Use my current location"==========================//
    const handleSetLocation = async (id) => {
        setMediaItems((prev) =>
            prev.map((item) =>
                item.id === id ? { ...item, locating: true } : item
            )
        );

        try {
            const { lat, lng, accuracy, placeName, locationSource } =
                await getCurrentLocationWithLabel();

            // Save location into that media item
            setMediaItems((prev) =>
                prev.map((item) =>
                    item.id === id
                        ? {
                            ...item,
                            lat,
                            lng,
                            accuracy,
                            placeName,
                            locationSource,
                            locating: false,
                        }
                        : item
                )
            );
        } catch (err) {
            console.error("Geolocation error:", err);
            alert(
                "Could not get your location. Please enable location permission in your browser or skip geotagging."
            );
            // Turn off locating state
            setMediaItems((prev) =>
                prev.map((item) =>
                    item.id === id ? { ...item, locating: false } : item
                )
            );
        }
    };

    //=====================Manual Location Search (Address / Postcode)==============================//
    const handleToggleSearchLocation = (id) => {
        setMediaItems((prev) =>
            prev.map((item) =>
                item.id === id
                    ? { ...item, showSearch: !item.showSearch, searchResults: [] }
                    : item
            )
        );
    };

    const handleSearchQueryChange = (id, value) => {
        setMediaItems((prev) =>
            prev.map((item) =>
                item.id === id ? { ...item, searchQuery: value } : item
            )
        );
    };

    const handleSearchLocation = async (id) => {
        const thisItem = mediaItems.find((m) => m.id === id);
        if (!thisItem || !thisItem.searchQuery.trim()) return;

        setMediaItems((prev) =>
            prev.map((item) =>
                item.id === id
                    ? { ...item, searching: true, searchResults: [] }
                    : item
            )
        );

        try {
            const results = await geocodePlace(thisItem.searchQuery.trim());
            setMediaItems((prev) =>
                prev.map((item) =>
                    item.id === id
                        ? { ...item, searching: false, searchResults: results }
                        : item
                )
            );
        } catch (err) {
            console.error("Geocoding error:", err);
            alert("Could not find locations for your search.");
            setMediaItems((prev) =>
                prev.map((item) =>
                    item.id === id ? { ...item, searching: false } : item
                )
            );
        }
    };

    const handleChooseSearchResult = (id, result) => {
        setMediaItems((prev) =>
            prev.map((item) =>
                item.id === id
                    ? {
                        ...item,
                        lat: result.lat,
                        lng: result.lng,
                        accuracy: null,
                        placeName: result.label,
                        locationSource: "manual",
                        showSearch: false,
                        searchResults: [],
                    }
                    : item
            )
        );
    };

    //==================File Input (Upload from Device)=================//
    const handleFileChange = (e) => {
        const files = Array.from(e.target.files || []);
        if (!files.length) return;
        files.forEach((file) => addFileAsItem(file));
        e.target.value = "";
    };

    //=========================Camera Toggle (Open/Close Webcam)========================//
    const toggleCamera = () => {
        if (!showCamera) {
            window.__cameraErrorShown = false;
        }
        if (showCamera && isRecording) {
            stopRecording();
        }
        // Just open / close the webcam
        setShowCamera((prev) => !prev);
    };

    //=========================Capture Photo (from Webcam)===========================//
    const handleCapturePhoto = async () => {
        if (!webcamRef.current) return;

        const imageSrc = webcamRef.current.getScreenshot();
        if (!imageSrc) {
            alert("Camera not ready yet, please try again.");
            return;
        }

        const blob = await fetch(imageSrc).then((res) => res.blob());
        const file = new File([blob], `photo-${Date.now()}.jpg`, {
            type: "image/jpeg",
        });

        let initialLocation = {};

        // Attempt to auto-tag GPS location when capturing photo from camera
        try {
            initialLocation = await getCurrentLocationWithLabel();

            if (isTooImprecise(initialLocation.accuracy)) {
                alert(
                    "Your device only provided a very rough location (> 2km).\n\n" +
                    "For better accuracy, please search the place or postcode manually."
                );
            }
        } catch (e) {
            console.warn("Could not get location at capture time:", e);
        }

        addFileAsItem(file, initialLocation);
    };

    //====================Start Video Recording (Webcam)================================//
    const startRecording = async () => {
        if (!webcamRef.current || !webcamRef.current.stream) {
            alert("Camera not ready yet.");
            return;
        }

        recordedChunksRef.current = [];
        setRecordTime(0);

        if (timerRef.current) clearInterval(timerRef.current);
        timerRef.current = setInterval(() => {
            setRecordTime((prev) => prev + 1);
        }, 1000);

        try {
            const stream = webcamRef.current.stream;
            const audioTracks = stream.getAudioTracks();

            if (!audioTracks || audioTracks.length === 0) {
                alert(
                    "No microphone track was found.\n\n" +
                    "Please check that:\n" +
                    "• Your browser has microphone permission for this site\n" +
                    "• Your mic is not blocked in the URL bar\n"
                );
            }

            const mediaRecorder = new MediaRecorder(stream, {
                mimeType: "video/webm;codecs=vp8,opus",
            });

            mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    recordedChunksRef.current.push(event.data);
                }
            };

            mediaRecorder.onstop = () => {
                const blob = new Blob(recordedChunksRef.current, {
                    type: "video/webm",
                });

                const file = new File([blob], `recording-${Date.now()}.webm`, {
                    type: "video/webm",
                });

                addFileAsItem(file, recordingLocationRef.current || {});
                recordedChunksRef.current = [];
                recordingLocationRef.current = null;
            };

            mediaRecorder.start();
            mediaRecorderRef.current = mediaRecorder;
            setIsRecording(true);
        } catch (err) {
            console.error("Could not start recording:", err);
            alert("Video recording is not supported in this browser.");
            if (timerRef.current) {
                clearInterval(timerRef.current);
                timerRef.current = null;
            }
        }
    };

    //==========================Stop Video Recording=================================//
    const stopRecording = () => {
        if (mediaRecorderRef.current) {
            mediaRecorderRef.current.stop();
            mediaRecorderRef.current = null;
        }
        setIsRecording(false);

        if (timerRef.current) {
            clearInterval(timerRef.current);
            timerRef.current = null;
        }
        setRecordTime(0);
    };

    const uploadSingleItem = async (
        item,
        { askForLocation = true, showAlerts = true } = {}
    ) => {
        const id = item.id;

        setMediaItems((prev) =>
            prev.map((m) => (m.id === id ? { ...m, uploading: true } : m))
        );

        let workingItem = item;
        //If no location → optionally ask user for GPS first
        try {
            if (askForLocation && (!workingItem.lat || !workingItem.lng)) {
                const wantsLocation = window.confirm(
                    "This photo/video has no location.\nDo you want to use your current location?"
                );
                if (wantsLocation) {
                    try {
                        const { lat, lng, accuracy, placeName, locationSource } =
                            await getCurrentLocationWithLabel();
                        //Save the new GPS data into local state
                        setMediaItems((prev) =>
                            prev.map((m) =>
                                m.id === id
                                    ? {
                                        ...m,
                                        lat,
                                        lng,
                                        accuracy,
                                        placeName: m.placeName || placeName,
                                        locationSource,
                                    }
                                    : m
                            )
                        );

                        workingItem = {
                            ...workingItem,
                            lat,
                            lng,
                            accuracy,
                            placeName: workingItem.placeName || placeName,
                            locationSource,
                        };
                    } catch (geoErr) {
                        console.error("Geolocation error before upload:", geoErr);
                        if (showAlerts) {
                            alert(
                                "Could not get your location. Uploading without location instead."
                            );
                        }
                    }
                }
            }

            //====================Prepare Cloudinary upload data===================//
            const shortUuid = crypto.randomUUID().split("-")[0];
            const publicIdFromTitle = workingItem.title
                .trim()
                .toLowerCase()
                .replace(/\s+/g, "-")
                .replace(/[^a-z0-9-_]/g, "")
                + "-" + shortUuid;

            const formData = new FormData();
            formData.append("file", workingItem.file);
            formData.append("upload_preset", UPLOAD_PRESET);
            formData.append(
                "resource_type",
                workingItem.file.type.startsWith("video/") ? "video" : "image"
            );

            let contextStr = `title=${workingItem.title}`;
            if (workingItem.lat && workingItem.lng) {
                contextStr += `|lat=${workingItem.lat}|lng=${workingItem.lng}`;
            }
            if (workingItem.accuracy) {
                contextStr += `|accuracy=${workingItem.accuracy}`;
            }
            if (workingItem.placeName) {
                const safeLabel = workingItem.placeName.replace(/\|/g, "-");
                contextStr += `|place=${safeLabel}`;
            }
            formData.append("context", contextStr);
            formData.append("public_id", publicIdFromTitle);

            //===============================Upload to Cloudinary===============//
            const res = await fetch(
                workingItem.file.type.startsWith("video/")
                    ? `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/video/upload`
                    : `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
                { method: "POST", body: formData }
            );
            const data = await res.json();

            if (data.secure_url) {
                const finalItem = {
                    ...workingItem,
                    uploadedUrl: data.secure_url,
                    publicId: data.public_id,
                };

                const uploadedMedia = {
                    tripId,
                    placeId,
                    publicId: finalItem.publicId,
                    url: finalItem.uploadedUrl,
                    title: finalItem.title,
                    lat: finalItem.lat ?? null,
                    lng: finalItem.lng ?? null,
                    placeName: finalItem.placeName || "",
                    accuracyM: finalItem.accuracy ?? null,
                    mediaType: finalItem.file.type.startsWith("video/") ? "video" : "image",
                };

                notifyParent(uploadedMedia);

                setMediaItems((prev) => {
                    const toRemove = prev.find((m) => m.id === id);
                    if (toRemove?.preview) URL.revokeObjectURL(toRemove.preview);
                    return prev.filter((m) => m.id !== id);
                });

                if (showAlerts) alert("Upload successful!");
                return true;
            } else {
                console.error("Cloudinary error:", data);
                setMediaItems((prev) =>
                    prev.map((m) => (m.id === id ? { ...m, uploading: false } : m))
                );
                if (showAlerts) alert("Upload failed.");
                return false;
            }
        } catch (err) {
            console.error(err);
            setMediaItems((prev) =>
                prev.map((m) => (m.id === id ? { ...m, uploading: false } : m))
            );
            if (showAlerts) alert("Upload failed.");
            return false;
        }
    };

    //=================Select / Deselect items for batch actions==========//
    const toggleSelectOne = (id) => {
        setMediaItems((prev) =>
            prev.map((item) =>
                item.id === id ? { ...item, selected: !item.selected } : item
            )
        );
    };

    const toggleSelectAll = () => {
        setMediaItems((prev) => {
            const allSelected = prev.length > 0 && prev.every((i) => i.selected);
            return prev.map((i) => ({ ...i, selected: !allSelected }));
        });
    };

    //=============================Batch Upload Selected Items=================//
    const handleUploadSelected = async () => {
        const selectedItems = mediaItems.filter((m) => m.selected);
        if (!selectedItems.length) {
            alert("No items selected to upload.");
            return;
        }

        const missingLocationCount = selectedItems.filter(
            (m) => !m.lat || !m.lng
        ).length;

        let message = `Upload ${selectedItems.length} selected item(s)?`;
        if (missingLocationCount > 0) {
            message +=
                `\n\n${missingLocationCount} selected item(s) do not have a location.\n` +
                "They will be uploaded without geotag, and TripMate will attach them to your currently selected stop on the map.";
        }

        const proceed = window.confirm(message);
        if (!proceed) return;

        setIsBatchUploading(true);

        //count how many actually succeed
        let successCount = 0;

        for (const item of selectedItems) {
            const ok = await uploadSingleItem(item, {
                askForLocation: false,
                showAlerts: false,
            });
            if (ok) successCount++;
        }

        setIsBatchUploading(false);

        // smarter messages
        if (successCount === 0) {
            alert("No items were uploaded. Please try again.");
        } else if (successCount < selectedItems.length) {
            alert(
                `Uploaded ${successCount} of ${selectedItems.length} item(s).\n` +
                "Some uploads failed."
            );
        } else {
            alert(`Uploaded ${successCount} item(s).`);
        }

        // tell parent how many were uploaded
        try {
            notifyAllDone(successCount);
        } catch (e) {
            console.warn("notifyAllDone threw an error:", e);
        }
    };

    //================Delete from Cloudinary (single)====================//
    const deleteFromCloudinary = async (publicId) => {
        if (!publicId) return false;

        try {
            const res = await fetch("/api/cloudinary-delete", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ publicId }),
            });

            const data = await res.json();

            if (data.result === "ok") {
                return true;
            } else {
                console.error("Cloudinary delete error:", data);
                alert("Failed to delete from cloud.");
                return false;
            }
        } catch (err) {
            console.error("Delete error:", err);
            alert("Failed to delete from cloud.");
            return false;
        }
    };

    //=======================Delete from Cloudinary (selected)====================//
    const handleDeleteSelected = async () => {
        const selectedItems = mediaItems.filter((m) => m.selected);
        if (!selectedItems.length) {
            alert("No items selected to delete.");
            return;
        }

        const uploadedCount = selectedItems.filter((m) => m.publicId).length;

        let message = `Remove ${selectedItems.length} selected item(s) from this list?`;
        if (uploadedCount > 0) {
            message +=
                `\n\n${uploadedCount} of them were already saved to TripMate cloud ` +
                "and will also be deleted from cloud storage.";
        }

        const ok = window.confirm(message);
        if (!ok) return;

        setIsBatchDeleting(true);

        for (const item of selectedItems) {
            if (item.publicId) {
                try {
                    await deleteFromCloudinary(item.publicId);
                } catch (e) {
                    console.error("Failed to delete from cloud:", item.id, e);
                }
            }
            if (item.preview) {
                URL.revokeObjectURL(item.preview);
            }
        }

        setMediaItems((prev) => prev.filter((m) => !m.selected));
        setIsBatchDeleting(false);
        alert("Selected items removed.");
    };

    const updateTitleOnCloudinary = async (publicId, newTitle) => {
        if (!publicId || !newTitle) return null;

        try {
            const res = await fetch(
                "/api/cloudinary-update-title",
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ publicId, newTitle }),
                }
            );

            const data = await res.json();

            if (data.error) {
                console.error("Cloudinary update title error:", data);
                alert("Failed to update title in cloud.");
                return null;
            }

            return data; // { publicId, secureUrl }
        } catch (err) {
            console.error("Update title error:", err);
            alert("Failed to update title in cloud.");
            return null;
        }
    };

    const selectedCount = mediaItems.filter((m) => m.selected).length;
    const allSelected =
        mediaItems.length > 0 && mediaItems.every((m) => m.selected);

    return (
        <div style={{ padding: "2rem 2.5rem", maxWidth: 900, margin: "auto" }}>
            {/* Header + camera / file buttons */}
            <div style={{ textAlign: "center", marginBottom: "2rem" }}>
                <p style={{ color: "#4b5563", marginBottom: "1.2rem", fontSize: "0.9rem" }}>
                    Capture new moments with your camera, or upload photos and videos
                    from your device.
                </p>

                <div
                    style={{
                        display: "flex",
                        justifyContent: "center",
                        gap: "1rem",
                        flexWrap: "wrap",
                        marginBottom: "0.25rem",
                    }}
                >
                    {/* Camera toggle button */}
                    <button
                        onClick={toggleCamera}
                        style={{
                            padding: "0.7rem 1.2rem",
                            borderRadius: 10,
                            background: "#f3f4f6",
                            border: "1px solid #d4d4d8",
                            fontWeight: 500,
                            cursor: "pointer",
                            minWidth: 170,
                        }}
                    >
                        📷 {showCamera ? "Close camera" : "Open camera"}
                    </button>

                    {/* File picker styled as button */}
                    <label
                        style={{
                            padding: "0.7rem 1.2rem",
                            borderRadius: 10,
                            background: "#f3f4f6",
                            border: "1px solid #d4d4d8",
                            fontWeight: 500,
                            cursor: "pointer",
                            minWidth: 170,
                        }}
                    >
                        📁 Choose files
                        <input
                            type="file"
                            accept="image/*,video/*"
                            multiple
                            onChange={handleFileChange}
                            style={{ display: "none" }}
                        />
                    </label>
                </div>

                {isRecording && (
                    <div
                        style={{
                            marginTop: "0.4rem",
                            fontSize: "0.85rem",
                            color: "#ef4444",
                            fontWeight: 600,
                        }}
                    >
                        ● Recording {formatTime(recordTime)}
                    </div>
                )}

                <p style={{ marginTop: "0.6rem", fontSize: "0.8rem", color: "#9ca3af" }}>
                    Tip: you can upload multiple photos and videos at once.
                </p>
            </div>

            {showCamera && (
                <div
                    style={{
                        marginBottom: "1rem",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                    }}
                >
                    <Webcam
                        audio={true}
                        ref={webcamRef}
                        screenshotFormat="image/jpeg"
                        videoConstraints={{ facingMode: "user" }}
                        audioConstraints={{
                            echoCancellation: true,
                            noiseSuppression: true,
                        }}
                        onUserMedia={async (stream) => {
                            // Now that CAMERA is allowed, ask for LOCATION
                            try {
                                if (!recordingLocationRef.current) {
                                    const loc = await getCurrentLocationWithLabel();
                                    recordingLocationRef.current = loc;
                                }
                            } catch (err) {
                                console.warn("Could not get location when opening camera:", err);
                                recordingLocationRef.current = null;
                                alert(
                                    "We couldn’t get your location just now.\n\n" +
                                    "You can still:\n" +
                                    "• Add the location later using “Use my current location”, OR\n" +
                                    "• Search for the place/postcode manually."
                                );
                            }
                        }}
                        onUserMediaError={(err) => {
                            console.error("Camera error:", err.name, err.message);

                            if (window.__cameraErrorShown) return;
                            window.__cameraErrorShown = true;

                            alert(
                                "Unable to access your camera.\n\n" +
                                "1. Click the lock / 'Not secure' icon next to localhost:3000.\n" +
                                "2. Open Site settings.\n" +
                                "3. Set Camera and Microphone to 'Allow' or 'Ask (default)'.\n" +
                                "4. Refresh the page and press 'Open camera' again."
                            );
                        }}
                        style={{
                            width: "100%",
                            maxWidth: 500,
                            borderRadius: 10,
                            border: "1px solid #e5e7eb",
                        }}
                    />

                    <div
                        style={{
                            marginTop: "0.5rem",
                            display: "flex",
                            gap: "0.5rem",
                            justifyContent: "center",
                            width: "100%",
                            maxWidth: 500,
                        }}
                    >
                        <button onClick={handleCapturePhoto}>📸 Take Photo</button>

                        {!isRecording ? (
                            <button onClick={startRecording}>🎥 Start Recording</button>
                        ) : (
                            <button onClick={stopRecording}>⏹ Stop Recording</button>
                        )}
                    </div>
                </div>
            )}


            {mediaItems.length > 0 && (
                <div
                    style={{
                        marginBottom: "1rem",
                        padding: "0.6rem 0.9rem",
                        borderRadius: 999,
                        background: "#f9fafb",
                        border: "1px solid #e5e7eb",
                        display: "flex",
                        alignItems: "center",
                        gap: "0.75rem",
                        flexWrap: "wrap",
                    }}
                >
                    <button
                        onClick={toggleSelectAll}
                        style={{
                            padding: "0.3rem 0.9rem",
                            borderRadius: 999,
                            border: "1px solid #d1d5db",
                            background: "#ffffff",
                            fontSize: "0.8rem",
                        }}
                    >
                        {allSelected ? "Unselect all" : "Select all"}
                    </button>

                    <span style={{ fontSize: "0.8rem", color: "#4b5563" }}>
                        {selectedCount} selected
                    </span>

                    <div
                        style={{
                            marginLeft: "auto",
                            display: "flex",
                            gap: "0.5rem",
                            flexWrap: "wrap",
                        }}
                    >
                        <button
                            onClick={handleUploadSelected}
                            disabled={!selectedCount || isBatchUploading || isBatchDeleting}
                            style={{
                                padding: "0.4rem 1rem",
                                borderRadius: 999,
                                border: "none",
                                background: "#16a34a",
                                color: "white",
                                fontWeight: 600,
                                fontSize: "0.85rem",
                                cursor:
                                    !selectedCount || isBatchUploading || isBatchDeleting
                                        ? "default"
                                        : "pointer",
                                opacity:
                                    !selectedCount || isBatchUploading || isBatchDeleting
                                        ? 0.6
                                        : 1,
                            }}
                        >
                            {isBatchUploading ? "Uploading..." : "Upload selected"}
                        </button>

                        <button
                            onClick={handleDeleteSelected}
                            disabled={!selectedCount || isBatchDeleting || isBatchUploading}
                            style={{
                                padding: "0.4rem 1rem",
                                borderRadius: 999,
                                border: "none",
                                background: "#ef4444",
                                color: "white",
                                fontWeight: 600,
                                fontSize: "0.85rem",
                                cursor:
                                    !selectedCount || isBatchDeleting || isBatchUploading
                                        ? "default"
                                        : "pointer",
                                opacity:
                                    !selectedCount || isBatchDeleting || isBatchUploading
                                        ? 0.6
                                        : 1,
                            }}
                        >
                            {isBatchDeleting ? "Deleting..." : "Delete selected"}
                        </button>
                    </div>
                </div>
            )}

            {/* GRID */}
            <div
                style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "1rem",
                    marginTop: "0.5rem",
                    justifyContent: "flex-start",
                }}
            >
                {mediaItems.map((item) => {
                    const isVideo = item.file.type.startsWith("video/");

                    return (
                        <div
                            key={item.id}
                            style={{
                                width: "calc(50% - 0.75rem)",
                                minWidth: 260,
                                background: "#ffffff",
                                borderRadius: 16,
                                padding: "0.9rem",
                                boxSizing: "border-box",
                                boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
                                border: item.selected
                                    ? "2px solid #16a34a"
                                    : "1px solid #e5e7eb",
                                transition: "border 0.15s ease, box-shadow 0.15s ease",
                            }}
                        >
                            {/* TITLE + CHECKBOX */}
                            {item.editingTitle ? (
                                <div style={{ marginBottom: "0.75rem" }}>
                                    <input
                                        type="text"
                                        value={item.title}
                                        onChange={(e) =>
                                            handleTitleChange(item.id, e.target.value)
                                        }
                                        style={{
                                            width: "100%",
                                            padding: "6px 8px",
                                            borderRadius: 8,
                                            border: "1px solid #d1d5db",
                                            marginBottom: "6px",
                                            fontSize: "0.9rem",
                                        }}
                                    />
                                    <button
                                        onClick={() => handleSaveTitle(item.id)}
                                        style={{
                                            padding: "6px 10px",
                                            background: "#22c55e",
                                            color: "white",
                                            borderRadius: 6,
                                            fontSize: "0.8rem",
                                            fontWeight: 600,
                                        }}
                                    >
                                        Save title
                                    </button>
                                </div>
                            ) : (
                                <div
                                    style={{
                                        marginBottom: "0.75rem",
                                        display: "flex",
                                        justifyContent: "space-between",
                                        alignItems: "center",
                                        gap: "0.5rem",
                                    }}
                                >
                                    <label
                                        style={{
                                            display: "flex",
                                            alignItems: "center",
                                            gap: "0.4rem",
                                            flex: 1,
                                            cursor: "pointer",
                                        }}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={item.selected || false}
                                            onChange={() => toggleSelectOne(item.id)}
                                        />
                                        <span
                                            style={{
                                                fontWeight: 600,
                                                fontSize: "0.95rem",
                                                overflow: "hidden",
                                                textOverflow: "ellipsis",
                                                whiteSpace: "nowrap",
                                            }}
                                        >
                                            {item.title}
                                        </span>
                                    </label>
                                    <button
                                        onClick={() => handleStartEditTitle(item.id)}
                                        style={{
                                            padding: "4px 8px",
                                            background: "#2563eb",
                                            color: "white",
                                            borderRadius: 6,
                                            fontSize: "0.75rem",
                                            whiteSpace: "nowrap",
                                        }}
                                    >
                                        Edit title
                                    </button>
                                </div>
                            )}

                            {/* LOCATION BLOCK */}
                            <div
                                style={{
                                    marginBottom: "0.8rem",
                                    fontSize: "0.8rem",
                                    padding: "0.55rem 0.7rem",
                                    borderRadius: 10,
                                    background: "#f8fafc",
                                }}
                            >
                                {item.lat && item.lng ? (
                                    <>
                                        <div style={{ fontWeight: 600 }}>
                                            📍 {item.placeName || "Location attached"}
                                        </div>
                                        {item.accuracy && (
                                            <div
                                                style={{
                                                    fontSize: "0.75rem",
                                                    color: "#6b7280",
                                                    marginTop: 2,
                                                }}
                                            >
                                                ~{Math.round(item.accuracy)} m accuracy
                                            </div>
                                        )}
                                        {isTooImprecise(item.accuracy) && (
                                            <div
                                                style={{
                                                    fontSize: "0.75rem",
                                                    color: "#d97706",
                                                    marginTop: 2,
                                                }}
                                            >
                                                ⚠️ Location is very approximate. For better accuracy,
                                                please search by address / postcode.
                                            </div>
                                        )}
                                    </>
                                ) : (
                                    <>
                                        <div style={{ color: "#6b7280", fontWeight: 600 }}>
                                            📍 No location added yet
                                        </div>
                                        <div
                                            style={{
                                                marginTop: "0.25rem",
                                                fontSize: "0.75rem",
                                                color: "#d97706",
                                            }}
                                        >
                                            Tip: Adding a location helps TripMate place this on your
                                            travel route!
                                        </div>
                                    </>
                                )}

                                <div
                                    style={{
                                        marginTop: "0.45rem",
                                        display: "flex",
                                        gap: "0.4rem",
                                    }}
                                >
                                    <button
                                        onClick={() => handleSetLocation(item.id)}
                                        disabled={item.locating}
                                        style={{
                                            padding: "6px 8px",
                                            fontSize: "0.75rem",
                                            borderRadius: 6,
                                            flex: 1,
                                        }}
                                    >
                                        {item.locating
                                            ? "Getting location..."
                                            : "Use my current location"}
                                    </button>

                                    <button
                                        onClick={() => handleToggleSearchLocation(item.id)}
                                        style={{
                                            padding: "6px 8px",
                                            fontSize: "0.75rem",
                                            borderRadius: 6,
                                            flex: 1,
                                        }}
                                    >
                                        Search place / postcode
                                    </button>
                                </div>

                                {item.showSearch && (
                                    <div style={{ marginTop: "0.5rem" }}>
                                        <div
                                            style={{
                                                display: "flex",
                                                gap: "0.3rem",
                                                marginBottom: "0.25rem",
                                            }}
                                        >
                                            <input
                                                type="text"
                                                placeholder="e.g. Clementi Street 14, 120101"
                                                value={item.searchQuery}
                                                onChange={(e) =>
                                                    handleSearchQueryChange(item.id, e.target.value)
                                                }
                                                style={{
                                                    flex: 1,
                                                    fontSize: "0.75rem",
                                                    padding: "4px 6px",
                                                    borderRadius: 6,
                                                    border: "1px solid #d1d5db",
                                                }}
                                            />
                                            <button
                                                onClick={() => handleSearchLocation(item.id)}
                                                disabled={item.searching}
                                                style={{
                                                    fontSize: "0.75rem",
                                                    borderRadius: 6,
                                                    padding: "4px 8px",
                                                }}
                                            >
                                                {item.searching ? "Searching..." : "Search"}
                                            </button>
                                        </div>

                                        {item.searchResults.length > 0 && (
                                            <ul
                                                style={{
                                                    listStyle: "none",
                                                    padding: 0,
                                                    margin: 0,
                                                    maxHeight: 120,
                                                    overflowY: "auto",
                                                    border: "1px solid #ddd",
                                                    borderRadius: 6,
                                                    background: "white",
                                                }}
                                            >
                                                {item.searchResults.map((res, idx) => (
                                                    <li
                                                        key={idx}
                                                        onClick={() =>
                                                            handleChooseSearchResult(item.id, res)
                                                        }
                                                        style={{
                                                            padding: "4px 6px",
                                                            cursor: "pointer",
                                                            borderBottom:
                                                                idx !== item.searchResults.length - 1
                                                                    ? "1px solid #eee"
                                                                    : "none",
                                                            fontSize: "0.75rem",
                                                        }}
                                                    >
                                                        {res.label}
                                                    </li>
                                                ))}
                                            </ul>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* PREVIEW */}
                            {(() => {
                                const src = item.uploadedUrl || item.preview;
                                if (!src) return null;
                                // const fullSrc = item.uploadedUrl || src;
                                const PREVIEW_HEIGHT = 180;

                                return (
                                    <div
                                        onClick={() => setPreviewItem(item)}
                                        style={{ display: "block", cursor: "zoom-in" }}
                                        title="Click to preview"
                                    >
                                        {isVideo ? (
                                            <video
                                                src={src}
                                                style={{
                                                    width: "100%",
                                                    height: PREVIEW_HEIGHT,
                                                    borderRadius: 10,
                                                    boxShadow: "0 1px 4px rgba(0,0,0,0.12)",
                                                    objectFit: "cover",
                                                    backgroundColor: "#000",
                                                }}
                                            />
                                        ) : (
                                            <img
                                                src={src}
                                                alt="preview"
                                                style={{
                                                    width: "100%",
                                                    height: PREVIEW_HEIGHT,
                                                    borderRadius: 10,
                                                    objectFit: "cover",
                                                    boxShadow: "0 1px 4px rgba(0,0,0,0.12)",
                                                    backgroundColor: "#f3f4f6",
                                                }}
                                            />
                                        )}
                                    </div>
                                );
                            })()}

                            {item.uploadedUrl && (
                                <div
                                    style={{
                                        marginTop: "0.6rem",
                                        fontSize: "0.8rem",
                                    }}
                                >
                                    <span
                                        style={{
                                            color: "#16a34a",
                                            fontWeight: 600,
                                        }}
                                    >
                                        ✓ Saved to TripMate cloud
                                    </span>
                                    <br />
                                    <a
                                        href={item.uploadedUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        style={{ wordBreak: "break-all" }}
                                    >
                                        🔗 Open full size
                                    </a>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
            {/* LIGHTBOX / PREVIEW MODAL */}
            {previewItem && (
                <div
                    onClick={() => setPreviewItem(null)}
                    style={{
                        position: "fixed",
                        inset: 0,
                        backgroundColor: "rgba(0,0,0,0.65)",
                        display: "flex",
                        justifyContent: "center",
                        alignItems: "center",
                        zIndex: 1200,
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
                        {/* Header */}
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
                                {previewItem.title || "Preview"}
                            </span>
                            <button
                                onClick={() => setPreviewItem(null)}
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

                        {/* Big image or video */}
                        {(() => {
                            const src = previewItem.uploadedUrl || previewItem.preview;
                            const isVideo = previewItem.file.type.startsWith("video/");
                            return isVideo ? (
                                <video
                                    src={src}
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
                                    src={src}
                                    alt={previewItem.title}
                                    style={{
                                        maxWidth: "80vw",
                                        maxHeight: "75vh",
                                        borderRadius: 10,
                                        objectFit: "contain",
                                        background: "black",
                                    }}
                                />
                            );
                        })()}
                    </div>
                </div>
            )}
        </div>
    );
}