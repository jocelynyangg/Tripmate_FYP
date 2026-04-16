import { useState, useRef, useEffect } from "react";

export default function ItineraryMap({ country, selectedPlaces = null, itinerary = null, onMapLoad = null, enlargeMarker = null }) {
    const mapRef = useRef(null);
    const mapInstanceRef = useRef(null);
    const markersRef = useRef([]);
    const itineraryMarkersRef = useRef([]);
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

    useEffect(() => {
        setActiveMarker(enlargeMarker);
    }, [enlargeMarker])

    const getLatLngFromCountry = (countryName) => {
        return new Promise((resolve, reject) => {
            const geocoder = new window.google.maps.Geocoder();
            geocoder.geocode({ address: countryName }, (results, status) => {
                if (status === "OK" && results[0]) {
                    resolve(results[0].geometry.location); // returns google.maps.LatLng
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
    }, [country]); // This triggers when you set "Singapore"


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

        if (itinerary) {
            const dayKeys = Object.keys(itinerary);

            dayKeys.forEach((day, dayIndex) => {
                const dayColor = iconColors[dayIndex] || iconColors[0];

                itinerary[day]?.forEach((place, index) => {
                    const marker = new window.google.maps.Marker({
                        position: {
                            lat: Number(place.latitude),
                            lng: Number(place.longitude),
                        },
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

                    marker.addListener("click", () => {
                        setActiveMarker(dayIndex + 1);
                    });

                    itineraryMarkersRef.current.push(marker);
                });
            });
        }
        applyActiveDaySize();
    }, [mapInstanceRef.current, itinerary]);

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
        applyActiveDaySize();
    }, [activeMarker, enlargeMarker]);

    return <div ref={mapRef} style={{ width: "100%", height: "100%" }} />;
};
