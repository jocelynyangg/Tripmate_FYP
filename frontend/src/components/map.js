import { useState, useRef, useEffect } from "react";

export default function Map({ country, selectedPlaces = null, itinerary = null, onMapLoad = null, enlargeMarker = null, recommendations = [], onAddRecommendation = null, itineraryDayOptions = [] }) {
    const mapRef = useRef(null);
    const mapInstanceRef = useRef(null);
    const markersRef = useRef([]);
    const itineraryMarkersRef = useRef([]);
    const directionsServiceRef = useRef(null);
    const directionsRenderersRef = useRef([]);
    const recommendationMarkersRef = useRef([]);
    const infoWindowRef = useRef(null);
    const iconColors = [
        "#e23e57",
        "#7045af",
        "#3498db",
        "#17b978",
        "#ec9b3b",
        "#2c365d",
        "#0c5d3c"
    ];
    const [activeMarker, setActiveMarker] = useState(null);
    const [mapReady, setMapReady] = useState(false);

    useEffect(() => {
        setActiveMarker(enlargeMarker);
    }, [enlargeMarker])

    const getLatLngFromCountry = (countryName) => {
        return new Promise((resolve, reject) => {
            const geocoder = new window.google.maps.Geocoder();

            geocoder.geocode({ address: countryName }, (results, status) => {
                if (status === "OK" && results[0]) {

                    const location = results[0].geometry.location;
                    const viewport = results[0].geometry.viewport;

                    resolve({
                        location,
                        viewport
                    });

                } else {
                    reject(status);
                }
            });
        });
    };

    useEffect(() => {
        // 1. Safety check: stop if no container or no country
        if (!mapRef.current || !country) return;

        // 2. Safety check: stop if Google Maps hasn't loaded yet
        if (!window.google || !window.google.maps) {
            console.error("Google Maps API not loaded yet");
            return;
        }

        const initializeMap = async () => {
            try {
                const latlng = await getLatLngFromCountry(country);

                // Create the map instance
                mapInstanceRef.current = new window.google.maps.Map(mapRef.current, {
                    center: latlng,
                    zoom: 12,
                    styles: [] // You can add your dark mode styles here
                });

                // FIX THE TYPO HERE
                if (onMapLoad) {
                    onMapLoad(mapInstanceRef.current);
                }
            } catch (error) {
                console.error("Geocoding or Map Init Error:", error);
            }
        };

        initializeMap();
    }, [country]);

    useEffect(() => {
        if (!mapRef.current) return;

        getLatLngFromCountry(country).then(({ location, viewport }) => {
            const map = new window.google.maps.Map(mapRef.current, {
                center: location,
                zoom: 5, // default zoom, will adjust for bounds
                scrollwheel: true,
                gestureHandling: "auto"
            });

            mapInstanceRef.current = map;
            if (viewport) {
                map.fitBounds(viewport);
            }


            setMapReady(true);

            if (window.google && window.google.maps) {
                directionsServiceRef.current = new window.google.maps.DirectionsService();
            }
            onMapLoad?.(map);
        });
    }, []);

    useEffect(() => {
        if (!mapInstanceRef.current) return;

        markersRef.current?.forEach(m => m.setMap(null));
        markersRef.current = [];

        const icon = {
            path: "M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z",
            fillColor: "#46CDCF",
            fillOpacity: 1,
            strokeColor: "#ffffff",
            strokeWeight: 2,
            scale: 1.7,
            labelOrigin: new window.google.maps.Point(12, 10)
        }

        selectedPlaces?.forEach(place => {
            const marker = new window.google.maps.Marker({
                position: {
                    lat: Number(place.latitude),
                    lng: Number(place.longitude),
                },
                map: mapInstanceRef.current,
                title: place.place_name,
                icon,
                label: {
                    text: place.place_order.toString(),
                    color: "white",
                    fontSize: "15px",
                    fontWeight: "bold",
                },
            });

            markersRef.current.push(marker);
        });
    }, [mapInstanceRef.current, selectedPlaces]);

    useEffect(() => {
        if (!mapInstanceRef.current) return;

        // Clear existing itinerary markers
        itineraryMarkersRef.current?.forEach(m => m.setMap(null));
        itineraryMarkersRef.current = [];

        const bounds = new window.google.maps.LatLngBounds()

        if (itinerary) {
            const dayKeys = Object.keys(itinerary);

            dayKeys.forEach((day, dayIndex) => {
                const dayColor = iconColors[dayIndex] || iconColors[0];

                itinerary[day]?.forEach((place, index) => {
                    const position = {
                        lat: Number(place.latitude),
                        lng: Number(place.longitude),
                    };
                    const marker = new window.google.maps.Marker({
                        position,
                        map: mapInstanceRef.current,
                        title: `${place.place_name} (Day ${dayIndex + 1})`,
                        icon: {
                            path: "M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z",
                            fillColor: dayColor,
                            fillOpacity: 1,
                            strokeColor: "#ffffff",
                            strokeWeight: 1.5,
                            scale: 1.7,
                            anchor: new window.google.maps.Point(12, 22),
                            labelOrigin: new window.google.maps.Point(12, 10),
                        },
                        label: {
                            text: (index + 1).toString(), // order within day
                            color: "white",
                            fontSize: "15px",
                            fontWeight: "bold",
                        },
                    });

                    // marker.addListener("click", () => {
                    //     setActiveMarker(prev => (prev === dayIndex + 1 ? null : dayIndex + 1));
                    // });
                    marker.addListener("click", () => {
                        const clickedDay = dayIndex + 1;

                        setActiveMarker(prev =>
                            prev === clickedDay ? null : clickedDay
                        );
                    });

                    itineraryMarkersRef.current.push(marker);

                    bounds.extend(position);
                });
            });
        }

        if (!bounds.isEmpty()) {
            zoomToAllMarkers(bounds);
        }

        applyActiveDaySize();
    }, [mapInstanceRef.current, itinerary]);

    const createRoute = () => {
        if (!mapReady || !itinerary) return;
        if (!window.google?.maps) return;

        clearRoutes();

        if (!activeMarker) return;

        const dayKeys = Object.keys(itinerary);

        dayKeys.forEach((day, dayIndex) => {
            if (dayIndex + 1 !== activeMarker) return;

            const places = itinerary[day];
            if (!places || places.length < 2) return;

            const origin = {
                lat: Number(places[0].latitude),
                lng: Number(places[0].longitude),
            };

            const destination = {
                lat: Number(places[places.length - 1].latitude),
                lng: Number(places[places.length - 1].longitude),
            };

            const waypoints = places.slice(1, -1).map(p => ({
                location: {
                    lat: Number(p.latitude),
                    lng: Number(p.longitude),
                },
                stopover: true,
            }));

            const renderer = new window.google.maps.DirectionsRenderer({
                suppressMarkers: true,
                preserveViewport: true,
                polylineOptions: {
                    strokeColor: iconColors[dayIndex] || "#e23e57",
                    strokeOpacity: 0.9,
                    strokeWeight: 6,
                },
            });

            renderer.setMap(mapInstanceRef.current);

            directionsServiceRef.current.route(
                {
                    origin,
                    destination,
                    waypoints,
                    travelMode: window.google.maps.TravelMode.DRIVING,
                },
                (result, status) => {
                    if (status === "OK") {
                        renderer.setDirections(result);
                        directionsRenderersRef.current.push(renderer);
                    }
                }
            );
        });
    }

    const clearRoutes = () => {
        if (!directionsRenderersRef.current) return;
        directionsRenderersRef.current.forEach(renderer => renderer.setMap(null));
        directionsRenderersRef.current = [];
    };

    const zoomToDayMarkers = (dayNumber) => {
        if (!mapInstanceRef.current) return;

        const dayMarkers = itineraryMarkersRef.current.filter(marker => {
            const markerDay = marker.getTitle().match(/\(Day (\d+)\)/)?.[1];
            return Number(markerDay) === Number(dayNumber);
        });

        if (!dayMarkers.length) return;

        if (dayMarkers.length === 1) {
            mapInstanceRef.current.setCenter(dayMarkers[0].getPosition());
            mapInstanceRef.current.setZoom(18);
            return;
        }

        const bounds = new window.google.maps.LatLngBounds();
        dayMarkers.forEach(marker => {
            bounds.extend(marker.getPosition());
        });

        mapInstanceRef.current.fitBounds(bounds);

        // Optional: prevent over-zoom if markers are extremely close
        window.google.maps.event.addListenerOnce(
            mapInstanceRef.current,
            "bounds_changed",
            () => {
                const currentZoom = mapInstanceRef.current.getZoom();
                mapInstanceRef.current.setZoom(currentZoom - 1);
            }
        );
    };

    const zoomToAllMarkers = () => {
        if (!mapInstanceRef.current || itineraryMarkersRef.current.length === 0)
            return;

        const bounds = new window.google.maps.LatLngBounds();

        itineraryMarkersRef.current.forEach(marker => {
            bounds.extend(marker.getPosition());
        });

        mapInstanceRef.current.fitBounds(bounds);

        // Optional: prevent too much zoom if markers very close
        const listener = window.google.maps.event.addListenerOnce(
            mapInstanceRef.current,
            "bounds_changed",
            () => {
                if (mapInstanceRef.current.getZoom() > 15) {
                    mapInstanceRef.current.setZoom(15);
                }
            }
        );
    };


    const applyActiveDaySize = () => {
        if (!mapInstanceRef.current) return;

        itineraryMarkersRef.current.forEach((marker) => {
            const markerDay = marker.getTitle().match(/\(Day (\d+)\)/)?.[1];
            const isActive = activeMarker && Number(markerDay) === Number(activeMarker);

            marker.setIcon({
                ...marker.getIcon(),
                scale: isActive ? 2.3 : 1.7,
                anchor: new window.google.maps.Point(12, 22),
                labelOrigin: new window.google.maps.Point(12, 10),
            });

            marker.setLabel({
                ...marker.getLabel(),
                fontSize: isActive ? "18px" : "15px",
            });

            marker.setZIndex(isActive ? 9999 : 1000);
        });
    }

    useEffect(() => {
        if (!mapInstanceRef.current) return;

        if (activeMarker) {
            zoomToDayMarkers(activeMarker);
        } else {
            zoomToAllMarkers();
        }

        applyActiveDaySize();
        createRoute();

    }, [activeMarker]);

    useEffect(() => {
        applyActiveDaySize();
        createRoute();
    }, [mapReady, activeMarker]);

    // Handle recommendation markers (from AI Tour Guide)
    useEffect(() => {
        if (!mapInstanceRef.current) return;

        // Clear existing recommendation markers
        recommendationMarkersRef.current?.forEach(m => m.setMap(null));
        recommendationMarkersRef.current = [];

        // Close any existing info window
        if (infoWindowRef.current) {
            infoWindowRef.current.close();
        }

        if (!recommendations || recommendations.length === 0) return;

        // Create info window if not exists
        if (!infoWindowRef.current) {
            infoWindowRef.current = new window.google.maps.InfoWindow();
        }

        const recommendationIcon = {
            path: "M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z",
            fillColor: "#FF6B35", // Orange color for recommendations
            fillOpacity: 1,
            strokeColor: "#ffffff",
            strokeWeight: 2,
            scale: 1.8,
            anchor: new window.google.maps.Point(12, 22),
            labelOrigin: new window.google.maps.Point(12, 10),
        };

        const optionHtml = [
            '<option value="places">Places to Visit</option>',
            ...itineraryDayOptions.map((opt) =>
                `<option value="${opt.dateKey}">${opt.label}</option>`
            ),
        ].join("");

        recommendations.forEach((place, index) => {
            const marker = new window.google.maps.Marker({
                position: {
                    lat: Number(place.latitude),
                    lng: Number(place.longitude),
                },
                map: mapInstanceRef.current,
                title: place.place_name,
                icon: recommendationIcon,
                label: {
                    text: "★",
                    color: "white",
                    fontSize: "14px",
                    fontWeight: "bold",
                },
                animation: window.google.maps.Animation.DROP,
                zIndex: 2000,
            });

            // Create info window content with Add button and target selector
            const contentDiv = document.createElement('div');
            contentDiv.className = 'recommendation-info-window';
            contentDiv.innerHTML = `
                <div style="padding: 8px; min-width: 220px; font-family: Arial, sans-serif;">
                    <h4 style="margin: 0 0 6px 0; font-size: 14px; color: #333;">${place.place_name}</h4>
                    <p style="margin: 0 0 8px 0; font-size: 12px; color: #666; line-height: 1.3;">${place.address || ''}</p>
                    ${place.rating ? `<p style="margin: 0 0 8px 0; font-size: 12px; color: #f4a825;">★ ${place.rating}</p>` : ''}
                    <label for="add-target-${index}" style="display: block; margin: 0 0 4px 0; font-size: 12px; color: #444;">Add to:</label>
                    <select id="add-target-${index}" style="width: 100%; margin: 0 0 8px 0; padding: 6px; border-radius: 4px; border: 1px solid #d1d5db; font-size: 12px;">
                        ${optionHtml}
                    </select>
                    <button id="add-place-${index}" style="
                        background: #46CDCF;
                        color: white;
                        border: none;
                        padding: 8px 16px;
                        border-radius: 4px;
                        cursor: pointer;
                        font-size: 12px;
                        font-weight: bold;
                        width: 100%;
                    ">+ Add</button>
                </div>
            `;

            marker.addListener("click", () => {
                infoWindowRef.current.setContent(contentDiv);
                infoWindowRef.current.open(mapInstanceRef.current, marker);

                // Add click handler for the Add button (after info window is opened)
                setTimeout(() => {
                    const addBtn = document.getElementById(`add-place-${index}`);
                    const targetSelect = document.getElementById(`add-target-${index}`);
                    if (addBtn) {
                        addBtn.onclick = () => {
                            if (onAddRecommendation) {
                                const selectedTarget = targetSelect?.value || "places";
                                const target = selectedTarget === "places"
                                    ? { type: "places" }
                                    : { type: "itinerary", dateKey: selectedTarget };

                                onAddRecommendation(place, target);
                                // Close info window and remove this marker
                                infoWindowRef.current.close();
                                marker.setMap(null);
                                recommendationMarkersRef.current = recommendationMarkersRef.current.filter(m => m !== marker);
                            }
                        };
                    }
                }, 100);
            });

            recommendationMarkersRef.current.push(marker);
        });

        // Fit bounds to show all recommendation markers
        if (recommendations.length > 0) {
            const bounds = new window.google.maps.LatLngBounds();
            recommendations.forEach(place => {
                bounds.extend({ lat: Number(place.latitude), lng: Number(place.longitude) });
            });
            // Also include existing places in bounds
            selectedPlaces?.forEach(place => {
                bounds.extend({ lat: Number(place.latitude), lng: Number(place.longitude) });
            });
            mapInstanceRef.current.fitBounds(bounds);
        }
    }, [mapInstanceRef.current, recommendations, onAddRecommendation, itineraryDayOptions]);

    return <div ref={mapRef} style={{ width: "100%", height: "100%" }} />;
};
