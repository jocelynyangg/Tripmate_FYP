import { useEffect, useRef, useState } from "react";
import { MdAdd, MdDeleteOutline, MdKeyboardArrowDown, MdOutlineMoreHoriz } from "react-icons/md";
import { FaPlay } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import axios from "axios";
import Snackbar from "../../components/snackbar";
import { getCloudinaryImage } from "../../common/utils";
import { Dropdown } from "antd";
import { Avatar, Menu, MenuItem } from "@mui/material";
import Map from "../../components/map";
import Footer from "../../components/footer";
import ChatBubble from "../../components/chat-bubble";
import isSameOrAfter from "dayjs/plugin/isSameOrAfter";
import "./livetilepreview.css";
dayjs.extend(isSameOrAfter);


const filterItems = [
    { key: "all", label: "All" },
    { key: "upcoming", label: "Upcoming" },
    { key: "past", label: "Past Trips" }
]

const LiveTile = ({ trip, onOpen }) => {
    return (
        <div className="live-tile-container" onClick={onOpen}>
            <div className="live-tile-content">
                {/* We use a div with background-image for the static fallback */}
                <div
                    className="tile-bg"
                    style={{ backgroundImage: `url(${trip.image})` }}
                />
                <div className="tile-overlay">
                    <div className="tile-info">

                        <h2 className="tile-title">{trip.title}</h2>
                        <p className="trip-dates">{trip.start_date ? `${dayjs(trip.start_date).format("DD MMM")} - ${dayjs(trip.end_date).format("DD MMM")}` : ""}</p>
                        <p className="tile-location">{trip.destination}</p>
                    </div>
                    <div className="play-button-circle">
                        <FaPlay />
                    </div>
                </div>
            </div>
        </div>
    );
};

export default function UserHome() {
    const navigate = useNavigate();
    const [trips, setTrips] = useState([]);
    const [filterTrips, setFilterTrips] = useState([]);
    const [guides] = useState([]);
    const [snackbar, setSnackbar] = useState({ open: false });
    const [isAuthenticated, setIsAuthenticated] = useState(false);

    // const defaultFilter = filterItems.find((f) => f.key === "upcoming");
    const defaultFilter = filterItems.find((f) => f.key === "all");
    const [activeFilter, setActiveFilter] = useState(defaultFilter);
    // const [filterItem, setFilterItem] = useState(defaultFilter);
    const [userProfile, setUserProfile] = useState(null);
    const [username, setUsername] = useState(null);
    const [currentUserId, setCurrentUserId] = useState(null);
    const mapInstanceRef = useRef(null);

    // carousell
    const containerRef = useRef(null);
    const itemRef = useRef(null);
    const [itemsPerPage, setItemsPerPage] = useState(1);
    const [currentIndex, setCurrentIndex] = useState(0);
    const translateX = itemRef.current ? -(currentIndex * itemRef.current.offsetWidth) : 0;

    const [anchorEl, setAnchorEl] = useState(null);
    const [tripIdToDelete, setTripIdToDelete] = useState(null);
    const openAction = Boolean(anchorEl);

    const handleCloseSnackbar = () => {
        setSnackbar((prev) => ({ ...prev, open: false }));
    };

    function updateItemsPerPage() {
        if (!containerRef.current || !itemRef.current) return;

        const containerWidth = containerRef.current.offsetWidth;
        const itemWidth = itemRef.current.offsetWidth;

        const count = Math.floor(containerWidth / itemWidth);
        setItemsPerPage(count > 0 ? count : 1);
    }

    // carousell
    useEffect(() => {
        updateItemsPerPage();
        window.addEventListener('resize', updateItemsPerPage);

        return () => window.removeEventListener('resize', updateItemsPerPage);
    }, []);

    const totalItems = filterTrips.length;
    const maxIndex = Math.max(0, totalItems - itemsPerPage);

    useEffect(() => {
        // wait for DOM to paint new items
        requestAnimationFrame(() => {
            updateItemsPerPage();
        });

        // reset carousel position
        setCurrentIndex(0);

        if (containerRef.current) {
            containerRef.current.scrollLeft = 0;
        }
    }, [filterTrips]);

    useEffect(() => {
        axios.get("/api/users/current", { withCredentials: true })
            .then(async (res) => {
                if (res.data.success) {
                    const user = res.data.data;
                    const dp = await getCloudinaryImage(user.profile_photo);
                    setUsername(user.username);
                    setUserProfile(dp);
                    setCurrentUserId(user.id);
                    setIsAuthenticated(true);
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
                setIsAuthenticated(false);
            });
    }, [username]);

    const getUserTrips = () => {
        axios.get("/api/trip/u/get", { withCredentials: true })
            .then((res) => {
                if (res.data.success) {
                    const data = res.data.data;
                    // const trips = Array.isArray(data) ? data : [].slice(currentIndex, currentIndex + itemsPerPage)
                    setTrips(data);
                    setFilterTrips(data);
                }
            }).catch((err) => {
                const errorMsg = err.response?.data?.msg || err.message || "Failed to load trips";
                setSnackbar({ open: true, severity: "error", message: errorMsg, autoHideDuration: 5000 })
            })
    }

    useEffect(() => {
        getUserTrips();
    }, []);

    const handlePrev = () => {
        setCurrentIndex((prev) => Math.max(prev - 1, 0));
    };

    const handleNext = () => {
        setCurrentIndex((prev) => Math.min(prev + 1, maxIndex));
    };

    const filterTrip = (selected) => {
        setActiveFilter(selected);
        const today = dayjs();

        const result = trips.filter((trip) => {
            if (!trip.start_date) {
                return selected.key === "all";
            }

            const tripDate = dayjs(trip.start_date);

            if (selected.key === "all") return true;

            if (selected.key === "upcoming") {
                return tripDate.isSameOrAfter(today, "day");
            }

            if (selected.key === "past") {
                return tripDate.isBefore(today, "day");
            }

            return false;
        });

        setFilterTrips(result);
    }

    useEffect(() => {
        filterTrip(activeFilter);
    }, [trips]);

    const gotoTrip = (tripId) => {
        navigate(`/trip/plan/${tripId}`);
    }

    const handleOpenAction = (e, id) => {
        // e.stopPropagation();
        setAnchorEl(e.currentTarget);
        setTripIdToDelete(id);
    };

    const handleCloseAction = () => {
        setAnchorEl(null);
    };

    const handleDelete = (id) => {
        axios.post(`/api/trip/delete/${id}`)
            .then(async (res) => {
                if (res.data.success) {
                    handleCloseAction();
                    setSnackbar({ open: true, severity: "success", message: res.data.msg, autoHideDuration: 5000 });
                    getUserTrips();
                }
            }).catch((err) => {
                setSnackbar({ open: true, severity: "error", message: err.response.data.msg, autoHideDuration: 5000 })
            })
    };


    return (
        <div className="main">
            <Snackbar
                open={snackbar.open}
                message={snackbar.message}
                severity={snackbar.severity}
                onClose={handleCloseSnackbar}
                autoHideDuration={snackbar.autoHideDuration}
            />
            <div className="user-home">
                <div className="section">
                    <div className="section-header">
                        <h3>Past Memories & Upcoming Trips</h3>
                        <button className="action-button blue float-end" onClick={() => navigate("/trip/create")}>
                            <MdAdd /> Plan new Trip
                        </button>
                    </div>
                    <Dropdown
                        styles={{ width: "100px" }}
                        menu={{
                            items: filterItems, onClick: (info) => {
                                const selected = filterItems.find((i) => i.key === info.key);
                                filterTrip(selected);
                            }
                        }}
                        trigger={['click']}
                    >
                        <a className="filter-select" onClick={(e) => e.preventDefault()}>
                            <span>
                                {activeFilter.label}
                                <MdKeyboardArrowDown fontSize={18} />
                            </span>
                        </a>
                    </Dropdown>

                    <div className="carousel-container">
                        <button
                            className="arrow prev-arrow"
                            onClick={handlePrev}
                            disabled={currentIndex === 0}
                        >&#10094;
                        </button>
                        <div className="carousel-viewport " ref={containerRef}>
                            <div className="carousel-track row"
                                style={{
                                    transform: `translateX(${translateX}px)`,
                                    transition: "transform 0.35s ease"
                                }}>
                                {filterTrips.length > 0 ? (
                                    filterTrips.map((trip, i) => (
                                        <div
                                            className="trip col-xxl-3 col-xl-4 col-lg-6"
                                            key={i}
                                            ref={i === 0 ? itemRef : null}
                                        >
                                            <img className="trip-image" src={trip.image} onClick={() => gotoTrip(trip.id)} />
                                            <span className="trip-dropdown"
                                                onClick={(e) => handleOpenAction(e, trip.id)}
                                                aria-label="more"
                                                id="long-button"
                                                aria-controls={openAction ? 'long-menu' : undefined}
                                                aria-expanded={openAction ? 'true' : undefined}
                                                aria-haspopup="true"
                                            >
                                                <MdOutlineMoreHoriz />
                                            </span>
                                            <Menu
                                                id="long-menu"
                                                anchorEl={anchorEl}
                                                open={openAction}
                                                onClose={handleCloseAction}
                                                slotProps={{
                                                    paper: {
                                                        style: {
                                                            // height: 20 * 4.5,
                                                            width: '20ch',
                                                        },
                                                    },
                                                    list: {
                                                        'aria-labelledby': 'long-button',
                                                    },
                                                }}
                                            >
                                                <MenuItem onClick={() => handleDelete(tripIdToDelete)} className="delete-trip">
                                                    <MdDeleteOutline /><span className="ms-2">Delete trip</span>
                                                </MenuItem>
                                                <MenuItem></MenuItem>
                                            </Menu>
                                            <div onClick={() => gotoTrip(trip.id)}>
                                                <p className="trip-title">{trip.title}</p>
                                                <span className="action">
                                                    <Avatar src={userProfile} sx={{ width: 28, height: 28 }} />
                                                    <p className="trip-dates">{trip.start_date ? `${dayjs(trip.start_date).format("DD MMM")} - ${dayjs(trip.end_date).format("DD MMM")}` : ""}</p>
                                                </span>

                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    <div className="empty-container">
                                        <p className="empty-message">
                                            No trips found.
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>
                        <button
                            className="arrow next-arrow"
                            onClick={handleNext}
                            disabled={currentIndex >= maxIndex}
                        >
                            &#10095;
                        </button>
                    </div>
                </div>

                {/* ADD THIS NEW SECTION HERE */}
                <div className="memories-section-divider">
                    <div className="memories-header">
                        <h3 className="memories-title">View Memories</h3>
                    </div>
                    <div className="live-tiles-grid row">
                        {filterTrips.length > 0 ? (
                            filterTrips.map((trip) => (
                                trip.timeline && (
                                    <LiveTile
                                        key={trip.id} // Unique key for React performance
                                        trip={trip}
                                        onOpen={() => navigate(`/trip/memories/${trip.id}`)}
                                    />
                                )

                            ))
                        ) : (
                            <p>No memories found.</p>
                        )}
                    </div>
                </div>
                <div className="section">
                    <div className="home-map">
                        <Map country="singapore" onMapLoad={(map) => mapInstanceRef.current = map} />
                    </div>
                </div>
                <div className="section">
                    <div className="section-container">
                        <h4>Your trips</h4>
                        <div>
                            {trips.length > 0 ? (
                                trips.slice(0, 2).map((trip, i) => (
                                    <div className="trip d-flex column-gap-4" onClick={() => gotoTrip(trip.id)}>
                                        <img className="trip-image" src={trip.image} />
                                        <div className="trip-row d-flex flex-direction-column">
                                            <p className="trip-title">{trip.title}</p>
                                            <span className="action d-flex align-items-center">
                                                <Avatar src={userProfile ?? null} sx={{ width: 28, height: 28 }} />
                                                <p className="trip-dates">{trip.start_date ? `${dayjs(trip.start_date).format("DD MMM")} - ${dayjs(trip.end_date).format("DD MMM")}` : ""}</p>
                                            </span>
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <div className="empty-container">
                                    <p className="empty-message">
                                        No guides found.
                                    </p>
                                </div>
                            )}
                        </div>
                        {trips.length > 2 && (
                            <div className="see-all" onClick={() => navigate(`/u/${username}`)}>See all</div>

                        )}
                    </div>
                    <div className="section-container">
                        <h4>Your guides</h4>
                        {guides.length ? (
                            <>
                            </>
                        ) : (
                            <div className="empty-container">
                                <p className="empty-message">
                                    No guides found.
                                </p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <Footer />

            {isAuthenticated && (
                <ChatBubble
                    tripId="home"
                    tripContext={{ destination: null }}
                    onPlaceRecommendations={() => { }}
                    userId={currentUserId}
                />
            )}
        </div>
    )
}