import { Avatar } from "@mui/material";
import axios from "axios";
import { useNavigate, useLocation } from "react-router-dom";
import { useEffect, useMemo, useState, useRef } from "react";
import { MdArrowDropDown, MdMenu, MdClose } from "react-icons/md";
import { PiSignOutLight, PiUserLight, PiBellLight, PiProjectorScreenChartLight } from "react-icons/pi";
import { getCloudinaryImage } from "../common/utils";
import VersionTag from "./version-tag";

export default function Navbar() {
    const navigate = useNavigate();
    const location = useLocation();
    const pathname = location.pathname;
    const [userFound, setUserFound] = useState(false);
    const [user, setUser] = useState(null);
    const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
    const [notificationDropdownOpen, setNotificationDropdownOpen] = useState(false);
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [lastNotificationFetch, setLastNotificationFetch] = useState(0);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const notificationRef = useRef(null);
    const mobileMenuRef = useRef(null);
    const NOTIFICATION_CACHE_TTL = 60000; // 60 seconds cache
    const publicPages = useMemo(() => ["/", "/login", "/register", "/forgot-password", "/project/document", "/trip/plan"], []);
    const specialPages = useMemo(() => ["/login", "/register", "/forgot-password"], []);
    const isReferralPage = (pathname) => { return /^\/[^\/]+$/.test(pathname); };
    const [isAgency, setIsAgency] = useState(false);

    useEffect(() => {
        const isAgency = user?.role === "agency" || user?.group_id === 2;
        const authenticated = sessionStorage.getItem("authenticated");
        if (authenticated) {
            getCurrentUser();
            fetchNotifications();
            setIsAgency(isAgency);
        }
    }, [user?.id])

    // Fetch notifications (with caching to reduce DB load)
    const fetchNotifications = (force = false) => {
        const now = Date.now();
        // Skip fetch if cache is still valid (unless forced)
        if (!force && now - lastNotificationFetch < NOTIFICATION_CACHE_TTL) return;

        setLastNotificationFetch(now);
        axios.get("/api/notifications")
            .then((res) => {
                if (res.data.success) {
                    setNotifications(res.data.data.notifications);
                    setUnreadCount(res.data.data.unreadCount);
                }
            })
            .catch((err) => console.error("Failed to fetch notifications:", err));
    };

    // Mark notification as read
    const markAsRead = (notificationId) => {
        axios.put(`/api/notifications/${notificationId}/read`)
            .then(() => {
                setNotifications(prev =>
                    prev.map(n => n.notification_id === notificationId ? { ...n, is_read: true } : n)
                );
                setUnreadCount(prev => Math.max(0, prev - 1));
            })
            .catch((err) => console.error("Failed to mark as read:", err));
    };

    // Mark all as read
    const markAllAsRead = () => {
        axios.put("/api/notifications/read-all")
            .then(() => {
                setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
                setUnreadCount(0);
            })
            .catch((err) => console.error("Failed to mark all as read:", err));
    };

    // Close notification dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (notificationRef.current && !notificationRef.current.contains(event.target)) {
                setNotificationDropdownOpen(false);
            }
            if (mobileMenuRef.current && !mobileMenuRef.current.contains(event.target)) {
                setMobileMenuOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    useEffect(() => {
        const authenticated = sessionStorage.getItem("authenticated");
        if (authenticated) {
            getCurrentUser();
            setUserFound(true);
            if (publicPages.includes(pathname)) {
                navigate("/home");
            }
        } else if (pathname.startsWith("/u/") || pathname.startsWith("/verification") || isReferralPage) {
            setUserFound(false);
        } else {
            setUserFound(false);
            if (!publicPages.includes(pathname)) {
                navigate("/");
            }
        }

    }, [userFound, pathname, publicPages, navigate]);

    const getCurrentUser = async () => {
        await getCurrentUser
        axios.get("/api/users/current")
            .then(async (res) => {
                if (res.data.success) {
                    let data = res.data.data;

                    if (data.profile_photo !== null) {
                        const url = await getCloudinaryImage(data.profile_photo);
                        data = { ...data, profile_photo: url };
                    }
                    setUser(data);
                }
            })
            .catch((err) => {
                if (err.response) {
                    console.error(`Failed to get user: ${err.response.data.msg ?? "Server Error: " + err.message}`);
                }
            })
    }

    const logout = () => {
        axios.post('/api/auth/logout')
            .then((res) => {
                if (res.data.success) {
                    sessionStorage.clear();
                    setIsAgency(false);
                    navigate("/");
                }
            }).catch((err) => {
                if (err.response) {
                    console.error(err.response.data.msg);
                }
            })
    }

    return (
        <div className={`top-nav ${specialPages.includes(pathname) ? "transparent" : ""}`}>
            <div className="nav-container">
                <div
                    className="logo-container"
                    onClick={() => {
                        if (isAgency) {
                            navigate("/agency/dashboard");
                        } else if (userFound) {
                            navigate("/home");
                        } else {
                            navigate("/");
                        }
                    }}

                >
                    <img src="/images/logo-icon.png" className="logo-icon" alt="logo" />
                    <p className="logo-name">tripmate</p>
                </div>
                {!(specialPages.includes(pathname)) && (
                    <>
                        {/* Mobile menu toggle */}
                        <button
                            className="mobile-menu-toggle"
                            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                            aria-label="Toggle menu"
                        >
                            {mobileMenuOpen ? <MdClose /> : <MdMenu />}
                        </button>
                        <nav className={`navbar ${mobileMenuOpen ? 'mobile-open' : ''}`} ref={mobileMenuRef}>
                            <div className="d-flex nav-links-container">
                                {!isAgency ? (
                                    <>
                                        <span
                                            className={`nav-link ${pathname === "/" ? "active" : ""}`}
                                            onClick={() => userFound ? navigate("/home") : navigate("/")}
                                        >
                                            Home
                                        </span>
                                        <span
                                            className={`nav-link ${pathname.startsWith("/travelpackage") ? "active" : ""}`}
                                            onClick={() => navigate("/travelpackage")}
                                        >
                                            Travel Agencies
                                        </span>
                                        <span className={`nav-link ${pathname === "/feed" ? "active" : ""}`} onClick={() => navigate("/feed")}>Travel Vlogs</span>
                                        {!userFound && (
                                            <span
                                                className={`nav-link ${pathname === "/project/document" ? "active" : ""}`}
                                                onClick={() => navigate("/project/document")}
                                            >
                                                Documentation
                                            </span>
                                        )}
                                    </>
                                ) : (
                                    <>
                                        <span
                                            className={`nav-link ${pathname === "/agency/dashboard" ? "active" : ""}`}
                                            onClick={() => navigate("/agency/dashboard")}
                                        >
                                            Dashboard
                                        </span>

                                        <span
                                            className={`nav-link ${pathname.startsWith("/feed") ? "active" : ""}`}
                                            onClick={() => navigate("/feed")}
                                        >
                                            Travel Vlogs
                                        </span>

                                        <span
                                            className={`nav-link ${pathname.startsWith("/agency/packages") ? "active" : ""}`}
                                            onClick={() => navigate("/agency/packages")}
                                        >
                                            Travel Package
                                        </span>

                                        <span
                                            className={`nav-link ${pathname.startsWith("/agency/enquiries") ? "active" : ""}`}
                                            onClick={() => navigate("/agency/enquiries")}
                                        >
                                            Enquiries
                                        </span>
                                        {/* <span
                                            className={`nav-link ${pathname.startsWith("/affiliate/dashboard") ? "active" : ""}`}
                                            onClick={() => navigate("/affiliate/dashboard")}
                                        >
                                            Affiliate Dashboard
                                        </span> */}
                                    </>
                                )}
                            </div>


                            {!userFound ? (
                                <div className="d-flex align-items-center auth-buttons">
                                    <span className="nav-login" onClick={() => { setMobileMenuOpen(false); navigate("/login"); }}>
                                        Login
                                    </span>
                                    <button className="nav-signup" onClick={() => { setMobileMenuOpen(false); navigate("/register"); }}>
                                        Signup
                                    </button>
                                    <VersionTag />
                                </div>
                            ) : (
                                <div className="d-flex align-items-center">
                                    {/* Notification Bell */}
                                    <div className="notification-container" ref={notificationRef}>
                                        <div
                                            className="notification-bell"
                                            onClick={() => {
                                                setNotificationDropdownOpen(!notificationDropdownOpen);
                                                if (!notificationDropdownOpen) fetchNotifications();
                                            }}
                                        >
                                            <PiBellLight className="bell-icon" />
                                            {unreadCount > 0 && (
                                                <span className="notification-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>
                                            )}
                                        </div>
                                        {notificationDropdownOpen && (
                                            <div className="notification-dropdown">
                                                <div className="notification-header">
                                                    <span>Notifications</span>
                                                    {unreadCount > 0 && (
                                                        <button onClick={markAllAsRead}>Mark all read</button>
                                                    )}
                                                </div>
                                                <div className="notification-list">
                                                    {notifications.length === 0 ? (
                                                        <div className="notification-empty">No notifications</div>
                                                    ) : (
                                                        notifications.map((notif) => (
                                                            <div
                                                                key={notif.notification_id}
                                                                className={`notification-item ${!notif.is_read ? 'unread' : ''}`}
                                                                onClick={() => !notif.is_read && markAsRead(notif.notification_id)}
                                                            >
                                                                <div className="notification-title">{notif.title}</div>
                                                                <div className="notification-message">{notif.message}</div>
                                                                <div className="notification-time">
                                                                    {new Date(notif.created_at).toLocaleDateString()}
                                                                </div>
                                                            </div>
                                                        ))
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {/* Profile Dropdown */}
                                    <div className="dropdown" onMouseEnter={() => setProfileDropdownOpen(true)} onMouseLeave={() => setProfileDropdownOpen(false)}>
                                        <span className="dropbtn">
                                            <Avatar
                                                src={user?.profile_photo}
                                                variant="circular"
                                                sx={{ width: 30, height: 30, marginRight: '10px', cursor: 'pointer' }}
                                            />
                                            {
                                                <span className="user-name">
                                                    <span>{user?.name}</span> <br />
                                                    <span className="username">@{user?.username}</span>
                                                </span>
                                                ??
                                                "No user found."
                                            }
                                            <MdArrowDropDown className="icon" />
                                        </span>
                                        {profileDropdownOpen && (
                                            <div className="dropdown-content">
                                                <span className="dropdown-item" onClick={() => navigate(`/u/${user?.username}`)}>
                                                    <PiUserLight className="icon" />
                                                    <span style={{ verticalAlign: "middle" }}>My Profile</span>
                                                </span>
                                                <span
                                                    className="dropdown-item"
                                                    onClick={() => {
                                                        if (isAgency) {
                                                            navigate("/affiliate/dashboard")
                                                        } else {
                                                            navigate("/affiliate/u/dashboard")
                                                        }
                                                    }
                                                    }
                                                >
                                                    <PiProjectorScreenChartLight className="icon" />
                                                    <span style={{ verticalAlign: "middle" }}>Affiliate Dashboard</span>
                                                </span>
                                                <span className="dropdown-item" onClick={logout}>
                                                    <PiSignOutLight className="icon" />
                                                    <span style={{ verticalAlign: "middle" }}>Logout</span>
                                                </span>
                                                <span className="dropdown-item-last" onClick={logout}>
                                                    <VersionTag />
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </nav>
                    </>
                )}
            </div>
        </div>
    );
};