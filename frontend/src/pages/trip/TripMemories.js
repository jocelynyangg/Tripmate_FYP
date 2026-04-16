import { useEffect, useState, useRef, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import dayjs from "dayjs";
import Map from "../../components/map";
import "./Viewslideshow.css";
import { FaPlay, FaPause } from "react-icons/fa";
import { MdClose, MdChevronLeft, MdChevronRight } from "react-icons/md";
import { HiVolumeUp, HiVolumeOff } from "react-icons/hi";
import ItineraryMap from "../../components/slideshow-map";

export default function TripMemories() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [tripData, setTripData] = useState(null);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [mediaIndex, setMediaIndex] = useState(0);
    const [isPlaying, setIsPlaying] = useState(true);
    const [isMuted, setIsMuted] = useState(false);
    const [country, setCountry] = useState("Singapore");

    const mapRef = useRef(null);
    const videoRef = useRef(null);

    useEffect(() => {
        axios.get(`/api/trip/memories/${id}`, { withCredentials: true })
            .then(res => {
                if (res.data.success) {
                    setTripData(res.data.data);
                    if (res.data.data.destination) setCountry(res.data.data.destination);
                }
            });
    }, [id]);

    // NEW: Logic to group the timeline into days for the Map component colors
    const groupedItinerary = useMemo(() => {
        if (!tripData?.timeline || !tripData?.start_date) return null;

        const groups = {};
        const start = dayjs(tripData.start_date).startOf('day');

        tripData.timeline.forEach((stop) => {
            const current = dayjs(stop.date).startOf('day');
            const dayNum = current.diff(start, 'day') + 1;
            const dayKey = dayNum > 0 ? dayNum.toString() : "1";

            if (!groups[dayKey]) groups[dayKey] = [];
            groups[dayKey].push(stop);
        });

        return groups;
    }, [tripData]);

    const handleNext = () => {
        if (!tripData?.timeline) return;
        const currentMedia = tripData.timeline[currentIndex]?.media || [];
        if (mediaIndex < currentMedia.length - 1) {
            setMediaIndex(prev => prev + 1);
        } else {
            setMediaIndex(0);
            setCurrentIndex(prev => (prev === tripData.timeline.length - 1 ? 0 : prev + 1));
        }
    };

    const handlePrev = () => {
        if (!tripData?.timeline) return;
        if (mediaIndex > 0) {
            setMediaIndex(prev => prev - 1);
        } else {
            const newIdx = currentIndex === 0 ? tripData.timeline.length - 1 : currentIndex - 1;
            setCurrentIndex(newIdx);
            setMediaIndex((tripData.timeline[newIdx]?.media?.length || 1) - 1);
        }
    };

    useEffect(() => {
        if (videoRef.current) {
            if (isPlaying) {
                videoRef.current.play().catch(() => setIsPlaying(false));
            } else {
                videoRef.current.pause();
            }
        }
    }, [isPlaying, currentIndex, mediaIndex]);

    useEffect(() => {
        let interval;
        const mediaUrl = tripData?.timeline?.[currentIndex]?.media?.[mediaIndex]?.url;
        const isVideo = /\.(mp4|webm|ogg|mov)$/i.test(mediaUrl);

        if (isPlaying && !isVideo && tripData) {
            interval = setInterval(handleNext, 4000);
        }
        return () => clearInterval(interval);
    }, [isPlaying, currentIndex, mediaIndex, tripData]);

    useEffect(() => {
        if (mapRef.current && tripData?.timeline?.[currentIndex]) {
            const { latitude, longitude } = tripData.timeline[currentIndex];
            mapRef.current.panTo({ lat: Number(latitude), lng: Number(longitude) });
            mapRef.current.setZoom(15);
        }
    }, [currentIndex, tripData]);

    const currentStop = tripData?.timeline?.[currentIndex];

    const calculateDay = () => {
        if (!tripData?.start_date || !currentStop?.date) return null;
        const start = dayjs(tripData.start_date).startOf('day');
        const current = dayjs(currentStop.date).startOf('day');
        const diff = current.diff(start, 'day') + 1;
        return diff > 0 ? `DAY ${String(diff).padStart(2, '0')}` : "DAY 01";
    };

    if (!tripData) return <div className="loading">Loading...</div>;

    const mediaUrl = currentStop?.media?.[mediaIndex]?.url;
    const isVideo = /\.(mp4|webm|ogg|mov)$/i.test(mediaUrl);
    const formattedDate = currentStop?.date ? dayjs(currentStop.date).format("DD MMMM YYYY") : "";

    return (
        <div className="sofia-container">
            <button className="close-btn" onClick={() => navigate("/")}><MdClose /></button>

            <div className="fullscreen-background">
                {isVideo ? (
                    <video
                        ref={videoRef}
                        key={mediaUrl}
                        src={mediaUrl}
                        className="active-media"
                        autoPlay
                        muted={isMuted}
                        playsInline
                        onEnded={handleNext}
                    />
                ) : (
                    <img key={mediaUrl} src={mediaUrl} className="active-media ken-burns" alt="Memory" />
                )}
            </div>

            <div className="slideshow-navigation">
                <button className="nav-arrow left" onClick={handlePrev}><MdChevronLeft /></button>
                <button className="nav-arrow right" onClick={handleNext}><MdChevronRight /></button>
            </div>

            <div className="sofia-overlay">
                <div className="text-content">
                    <div className="date-badge">
                        <span className="day-text">{calculateDay()}</span>
                        <span className="calendar-date">{formattedDate}</span>
                    </div>

                    <span className="slide-index">
                        {String(currentIndex + 1).padStart(2, '0')} / {String(tripData.timeline.length).padStart(2, '0')}
                    </span>
                    <h1 className="place-title">{currentStop?.place_name}</h1>
                    <div className="floating-map">
                        <ItineraryMap
                            country={country}
                            itinerary={groupedItinerary} // UPDATED: Now sends grouped days
                            enlargeMarker={currentIndex + 1}
                            onMapLoad={(map) => { mapRef.current = map; }}
                        />
                    </div>
                </div>
            </div>

            <div className="sofia-footer">
                <button className="ctrl-btn" onClick={() => setIsPlaying(!isPlaying)}>
                    {isPlaying ? <FaPause /> : <FaPlay />}
                </button>
                <button className="ctrl-btn" onClick={() => setIsMuted(!isMuted)}>
                    {isMuted ? <HiVolumeOff /> : <HiVolumeUp />}
                </button>
                <div className="sofia-progress">
                    <div className="fill" style={{ width: `${((currentIndex + 1) / tripData.timeline.length) * 100}%` }}></div>
                </div>
            </div>
        </div>
    );
}