import Snackbar from "../../components/snackbar";
import { buildCloudinaryUrl, getCloudinaryImage, getCloudinaryImageList } from "../../common/utils";
import { Avatar, Chip, Menu, MenuItem, } from "@mui/material";
import axios from "axios";
import { useEffect, useState } from "react";
import { MdAdd, MdDeleteOutline, MdEdit, MdEvent, MdOutlineMoreHoriz, MdOutlineSpaceDashboard, MdShare, MdVerified } from "react-icons/md";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import FollowList from "../../components/follow-list";
import Loading from "../../components/loading";
import ShareProfile from "../../components/share-profile";
import CustomDialog from "../../components/custom-dialog";
import LoginModal from "../../components/login-modal";
import ErrorPage from "../../components/error-page";
import dayjs from "dayjs";
import "../../styles/profile.css";
import ViewPost from "../../components/feed/view-post";
import ChatBubble from "../../components/chat-bubble";
import { FiLink, FiMapPin } from "react-icons/fi";

export default function UserProfile() {
    const navigate = useNavigate();
    const location = useLocation();
    const pathname = location.pathname;
    const { profile_u_id } = useParams();
    const bgImg = "/images/profile-bg/1.jpg";
    const [loadingPage, setLoadingPage] = useState(true);
    const [userFound, setUserFound] = useState(true);
    const [tab, setTab] = useState("plan");
    const [user, setUser] = useState(null);
    const [userData, setUserData] = useState(null);
    const [snackbar, setSnackbar] = useState({ open: false });
    const [isPrivate, setIsPrivate] = useState(true);
    const [openFollow, setOpenFollow] = useState(false);
    const [openShare, setOpenShare] = useState(false);
    const [openLogin, setOpenLogin] = useState(false);
    const [dialogVal, setDialogVal] = useState("follower");
    const [followedByUser, setFollowedByUser] = useState(false);
    const [isPublic, setIsPublic] = useState(pathname.startsWith(false));
    const [trips, setTrips] = useState([]);
    const profileLink = sessionStorage.getItem("profileLink");
    const [tripAnchorEl, setTripAnchorEl] = useState(null);
    // const [postAnchorEl, setPostAnchorEl] = useState(null);
    const [tripIdToDelete, setTripIdToDelete] = useState(null);
    // const [postIdToDelete, setPostIdToDelete] = useState(null);
    const openTripAction = Boolean(tripAnchorEl);
    // const openPostAction = Boolean(postAnchorEl);
    const [posts, setPosts] = useState([]);
    const [openPost, setOpenPost] = useState(false);
    const [selectedPost, setSelectedPost] = useState({});
    // const [openEdit, setOpenEdit] = useState(false);
    const isAuthenticated = sessionStorage.getItem("authenticated");
    const [currentUserId, setCurrentUserId] = useState(null);

    const handleCloseSnackbar = () => {
        setSnackbar(prev => ({ ...prev, open: false }));
    };

    const fetchCurrentUser = () => {
        axios.get("/api/users/current")
            .then(async (res) => {
                if (res.data.success) {
                    setUserFound(true);
                    let data = res.data.data;

                    if (data.profile_photo !== null) {
                        const url = await getCloudinaryImage(data.profile_photo);
                        data = { ...data, profile_photo: url };
                    }
                    setUser(data);
                    setCurrentUserId(user.id);
                    setLoadingPage(false);
                }
            })
            .catch((err) => {
                if (err.response) {
                    setLoadingPage(false);
                    setSnackbar(`Failed to get user: ${err.response.data.msg ?? "Server Error: " + err.message}`);
                }
            })
    }

    const fetchUser = () => {
        if (profile_u_id) {
            axios.get(`/api/users/byUsername/${profile_u_id}`)
                .then(async (res) => {
                    if (res.data.success) {
                        setUserFound(true);
                        let data = res.data.data;

                        if (data.profile_photo !== null) {
                            const url = await getCloudinaryImage(data.profile_photo);
                            data = { ...data, profile_photo: url };
                        }
                        setFollowedByUser(data.followedByUser);
                        setUserData(data);
                        setLoadingPage(false);
                    }
                })
                .catch((err) => {
                    if (err.response) {
                        setLoadingPage(false);
                        setUserFound(false);
                        setSnackbar(`Failed to get user: ${err.response.data.msg ?? "Server Error: " + err.message}`);
                    }
                })
        }
    }

    const followUser = () => {
        if (isPublic) {
            setOpenLogin(true);
            sessionStorage.setItem("profileLink", location.pathname);
        } else {
            axios.post(`/api/follow/follow/${user.id}`, { following_username: userData.username })
                .then(async (res) => {
                    if (res.data.success) {
                        fetchUser();
                        setLoadingPage(false);
                        setSnackbar({ open: true, severity: "success", message: res.data.msg });
                    }
                })
                .catch((err) => {
                    if (err.response) {
                        setLoadingPage(false);
                        setSnackbar(`Failed to get user: ${err.response.data.msg ?? "Server Error: " + err.message}`);
                    }
                })
        }

    }

    const unfollowUser = () => {
        axios.post(`/api/follow/unfollow/${user.id}`, { following_username: userData.username })
            .then(async (res) => {
                if (res.data.success) {
                    fetchUser();
                    setLoadingPage(false);
                    setSnackbar({ open: true, severity: "success", message: res.data.msg })
                }
            })
            .catch((err) => {
                if (err.response) {
                    setLoadingPage(false);
                    setSnackbar(`Failed to get user: ${err.response.data.msg ?? "Server Error: " + err.message}`);
                }
            })
    }

    const getUserTrips = () => {
        axios.get("/api/trip/u/get", { withCredentials: true })
            .then((res) => {
                if (res.data.success) {
                    const data = res.data.data;
                    // const trips = Array.isArray(data) ? data : [].slice(currentIndex, currentIndex + itemsPerPage)
                    setTrips(data);
                }
            }).catch((err) => {
                // setSnackbar({ open: true, severity: "error", message: err.response.data.msg, autoHideDuration: 5000 })
            })
    }

    const getUserPosts = () => {
        axios.get(`/api/content/u/get/${profile_u_id}`, { withCredentials: true })
            .then(async (res) => {
                if (res.data.success) {
                    const data = res.data.data;
                    const posts = await getCloudinaryImageList(data);
                    const postsWithImages = posts.map(post => ({
                        ...post,
                        images: post.images.map(img => ({
                            ...img,
                            media_url: buildCloudinaryUrl(img.media_url, img.media_type)
                        }))
                    }))
                    setPosts(postsWithImages);
                }
            }).catch((err) => {
                // setSnackbar({ open: true, severity: "error", message: err.response.data.msg, autoHideDuration: 5000 })
            })
    }

    useEffect(() => {
        if (isAuthenticated) {
            fetchCurrentUser();
            getUserTrips();
            getUserPosts();
        }
    }, [profile_u_id])

    useEffect(() => {
        setOpenFollow(false);
        if (user) {
            if (profile_u_id === user.username) {
                setUserData(user);
                setIsPrivate(true);
                setIsPublic(false);
            } else {
                fetchUser();
                setIsPrivate(false);
                setIsPublic(false);
            }
        } else {
            setIsPublic(true);
            fetchUser();
            setIsPrivate(false);
        }
    }, [user, profile_u_id, followedByUser, profileLink]);

    useEffect(() => { }, [userData, posts]);

    const handleClickOpen = (val) => {
        setDialogVal(val);
        setOpenFollow(true);
    };

    const handleCloseFollow = () => {
        setOpenFollow(false);
        fetchUser();
    };

    const handleLoginSuccess = async (profileLink) => {
        setOpenLogin(false);
        window.location.href = profileLink;
    }

    const gotoTrip = (tripId) => {
        navigate(`/trip/plan/${tripId}`);
    }

    const handleOpenAction = (e, id, type) => {
        if (type === "trip") {
            e.stopPropagation();
            setTripAnchorEl(e.currentTarget);
            setTripIdToDelete(id);
        }
        // else if (type === "post") {
        //     e.stopPropagation();
        //     setPostAnchorEl(e.currentTarget);
        //     setPostIdToDelete(id);
        // }
    };

    const handleCloseAction = (type) => {
        if (type === "trip") {
            setTripAnchorEl(null);
        }
        // else if (type === "post") {
        //     setPostAnchorEl(null);
        // }
    };

    const handleDelete = (id, type) => {
        if (type === "trip") {
            axios.post(`/api/trip/delete/${id}`)
                .then(async (res) => {
                    if (res.data.success) {
                        handleCloseAction("trip");
                        setSnackbar({ open: true, severity: "success", message: res.data.msg, autoHideDuration: 5000 });
                        getUserTrips();
                    }
                }).catch((err) => {
                    setSnackbar({ open: true, severity: "error", message: err.response.data.msg, autoHideDuration: 5000 })
                })
        }
        // else if (type === "post") {
        //     axios.post(`/api/content/delete/${id}`)
        //         .then(async (res) => {
        //             if (res.data.success) {
        //                 handleCloseAction("post");
        //                 setSnackbar({ open: true, severity: "success", message: res.data.msg, autoHideDuration: 5000 });
        //                 getUserPosts();
        //             }
        //         }).catch((err) => {
        //             setSnackbar({ open: true, severity: "error", message: err.response.data.msg, autoHideDuration: 5000 })
        //         })
        // }
    };

    const handleOpenPost = (post) => {
        setOpenPost(true);
        setSelectedPost(post);
    }

    const handlePostUpdated = (updatedPost) => {
        setPosts(prev =>
            prev.map(p => p.id === updatedPost.id ? updatedPost : p)
        );
    };

    // const handleOpenEditPost = (post) => {
    //     setSelectedPost({ ...post, oldImages: post.images });
    //     setOpenEdit(true);
    //     handleCloseAction("post");
    // }

    // const editPost = () => {
    //     const formData = new FormData();
    //     const post = selectedPost;

    //     // Append the image separately (if it exists)
    //     if (Array.isArray(post.images)) {
    //         post.images.forEach((file) => {
    //             formData.append("images", file);
    //         });
    //     }

    //     // Append other post fields as JSON string
    //     formData.append(
    //         "post",
    //         JSON.stringify({
    //             caption: post.caption,
    //             location: post.location,
    //             trip_id: post.trip_id,
    //             old_images: post.oldImages
    //         })
    //     );

    //     axios.post(`/api/content/update/${Number(post.id)}`, formData, {
    //         headers: { "Content-Type": "multipart/form-data" },
    //         withCredentials: true
    //     })
    //         .then((res) => {
    //             if (res.data.success) {
    //                 setSnackbar({ open: true, message: res.data.msg, severity: "success", autoHideDuration: 5000 });
    //                 setOpenEdit(false);
    //                 getUserPosts();
    //             }
    //         }).catch((err) => {
    //             setSnackbar({ open: true, severity: "error", message: err.response.data.msg, autoHideDuration: 5000 })
    //         })
    // }

    if (loadingPage) return <Loading />
    if (!userFound && !userData) return <ErrorPage message={`We could not find a user with the username ${profile_u_id}.`} />

    return (
        <div>
            <Snackbar
                open={snackbar.open}
                message={snackbar.message}
                severity={snackbar.severity}
                onClose={handleCloseSnackbar}
            />
            {userData &&
                <div style={{ paddingTop: "6vh" }}>
                    <div className="profile-background" style={{ backgroundImage: `url("${bgImg}")` }}>
                        <CustomDialog
                            open={openFollow}
                            onClose={handleCloseFollow}
                        >
                            <FollowList
                                authenticated={!isPublic}
                                value={dialogVal}
                                user={userData?.id}
                                currentUser={user?.id}
                            />
                        </CustomDialog>
                        <CustomDialog
                            open={openShare}
                            onClose={() => setOpenShare(false)}
                            closeIcon={true}
                        >
                            <ShareProfile pathname={pathname} />
                        </CustomDialog>
                        <CustomDialog
                            maxWidth="xs"
                            open={openLogin}
                            onClose={() => setOpenLogin(false)}
                            closeIcon={true}
                        >
                            <div className="login">
                                <LoginModal defaultMode="login" type={profileLink} onSuccess={handleLoginSuccess} />
                            </div>
                        </CustomDialog>
                        <CustomDialog
                            maxWidth="xl"
                            open={openPost}
                            onClose={() => setOpenPost(false)}
                            closeIcon={false}
                        >
                            <div className="view-post">
                                <ViewPost post={selectedPost} allowEdit={true} onClose={() => setOpenPost(false)} refreshPost={getUserPosts} onPostUpdated={handlePostUpdated} />
                            </div>
                        </CustomDialog>

                        {/* <CustomDialog
                            maxWidth="sm"
                            open={openEdit}
                            onClose={() => setOpenEdit(false)}
                            closeIcon={false}
                            specialAction={{ action: "Save" }}
                            headerText="Edit Post"
                            onSuccess={editPost}
                        >
                            <div className="create-post">
                                <CreatePostDetails post={selectedPost} setPost={setSelectedPost} isCreate={false} />
                            </div>
                        </CustomDialog> */}
                        <div className="main user d-flex">
                            <div className="profile-card">
                                <Avatar className="profile-photo" src={userData.profile_photo} />
                                <span className="name">{userData.name} {userData.verified && <MdVerified color="#1677ff" />}</span>
                                <span className="username">@{userData.username}</span>
                                <div className="follow-detail">
                                    <div onClick={() => handleClickOpen("followers")}>
                                        <span className="number">{userData.followers.length ?? 0}</span><br />
                                        Followers
                                    </div>
                                    <div onClick={() => handleClickOpen("following")}>
                                        <span className="number">{userData.following.length ?? 0}</span> <br />
                                        Following
                                    </div>
                                </div>
                                {isPrivate ?
                                    <div className="buttons">
                                        <button className="action-button" onClick={() => navigate("/setting")}>
                                            <MdEdit /> Edit
                                        </button>
                                        <button className="action-button dark" onClick={() => setOpenShare(true)}>
                                            <MdShare /> Share
                                        </button>
                                    </div> :
                                    <div className="buttons">
                                        {!followedByUser ?
                                            <button className="action-button blue" onClick={followUser}>
                                                Follow
                                            </button> :
                                            <button className="action-button" onClick={unfollowUser}>
                                                Following
                                            </button>
                                        }
                                        {/* <button className="action-button blue">Message</button> */}
                                    </div>
                                }
                            </div>
                            <div className="dashboard">
                                <div className="tab-nav">
                                    <div className={`nav-item ${tab === "plan" ? "active" : ""}`} onClick={() => setTab("plan")}>
                                        <MdEvent /> Trip Plans ({trips.length})
                                    </div>
                                    <div className={`nav-item ${tab === "post" ? "active" : ""}`} onClick={() => setTab("post")}>
                                        <MdOutlineSpaceDashboard /> Posts ({posts.length})
                                    </div>
                                    {/* <div className={`nav-item ${tab === "template" ? "active" : ""}`} onClick={() => setTab("template")}>
                                        <MdOutlineTextSnippet /> Templates
                                    </div> */}
                                </div>
                                <div className="tab-content">
                                    {tab === "plan" && (
                                        <div className="tab-container row">
                                            {(isAuthenticated && user.username === profile_u_id) ?
                                                (trips.length > 0 ? (
                                                    trips.map((trip, i) => (
                                                        <div className="content col-xxl-4 col-xl-6 col-lg-6" key={i}>
                                                            <img className="image" src={trip.image} alt={trip.title} onClick={() => gotoTrip(trip.id)} />
                                                            <span className="dropdown"
                                                                onClick={(e) => handleOpenAction(e, trip.id, "trip")}
                                                                aria-label="more"
                                                                id="long-button"
                                                                aria-controls={openTripAction ? 'long-menu' : undefined}
                                                                aria-expanded={openTripAction ? 'true' : undefined}
                                                                aria-haspopup="true"
                                                            >
                                                                <MdOutlineMoreHoriz />
                                                            </span>
                                                            <Menu
                                                                id="long-menu"
                                                                anchorEl={tripAnchorEl}
                                                                open={openTripAction}
                                                                onClose={() => handleCloseAction("trip")}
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
                                                                <MenuItem onClick={() => handleDelete(tripIdToDelete, "trip")} className="delete">
                                                                    <MdDeleteOutline /><span className="ms-2">Delete trip</span>
                                                                </MenuItem>
                                                                <MenuItem></MenuItem>
                                                            </Menu>
                                                            <div onClick={() => gotoTrip(trip.id)}>
                                                                <p className="title">{trip.title}</p>
                                                                <span className="action">
                                                                    <Avatar className="small-profile-photo" src={userData.profile_photo} />
                                                                    <p className="dates">{trip.start_date ? `${dayjs(trip.start_date).format("DD MMM")} - ${dayjs(trip.end_date).format("DD MMM")}` : ""}</p>
                                                                </span>
                                                            </div>
                                                        </div>
                                                    ))
                                                ) : (
                                                    <div className="empty-container">
                                                        <p className="empty-message">
                                                            You don't have any {tab} yet.
                                                        </p>
                                                        {userData.username === profile_u_id && (
                                                            <button className="action-button blue mt-2"><MdAdd /> Start</button>
                                                        )}
                                                    </div>
                                                )) : (
                                                    <div className="empty-container">
                                                        <p className="empty-message">
                                                            {!isAuthenticated ? "Login to see user trip planner." : "User trip planner is private"}
                                                        </p>
                                                    </div>
                                                )}
                                        </div>
                                    )}
                                    {tab === "post" && (
                                        <div className="tab-container row">
                                            {isAuthenticated ?
                                                (posts.length > 0 ? (
                                                    posts.map((post, i) => (
                                                        <div className="content col-xxl-4 col-xl-6 col-lg-6" key={i} onClick={() => handleOpenPost(post)}>
                                                            {post.location && <Chip className="location" icon={<FiMapPin />} label={post.location} />}
                                                            {post?.images[0]?.media_type === "image" ? (
                                                                <img
                                                                    src={post.images[0].media_url}
                                                                    alt="preview"
                                                                    className="image"
                                                                />
                                                            ) : (
                                                                <video controls muted
                                                                    src={post.images[0]?.media_url}
                                                                    className="image"
                                                                />
                                                            )}
                                                            {post.trip_planner &&
                                                                <Link to={`/trip/public/view/${post.trip_id}`} target="_blank">
                                                                    <Chip icon={<FiLink />} label={post.trip_planner} className="link" />
                                                                </Link>
                                                            }
                                                            {/* <img className="image" src={post.images[0].media_url} onClick={() => handleOpenPost(post)} /> */}
                                                            {/* <span className="dropdown"
                                                            onClick={(e) => handleOpenAction(e, post.id, "post")}
                                                            aria-label="more"
                                                            id="long-button"
                                                            aria-controls={openPostAction ? 'long-menu' : undefined}
                                                            aria-expanded={openPostAction ? 'true' : undefined}
                                                            aria-haspopup="true"
                                                        >
                                                            <MdOutlineMoreHoriz />
                                                        </span>
                                                        <Menu
                                                            id="long-menu"
                                                            anchorEl={postAnchorEl}
                                                            open={openPostAction}
                                                            onClose={() => handleCloseAction("post")}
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
                                                            <MenuItem onClick={() => handleDelete(postIdToDelete, "post")} className="delete">
                                                                <MdDeleteOutline /><span className="ms-2">Delete post</span>
                                                            </MenuItem>
                                                            <MenuItem onClick={() => handleOpenEditPost(post)}>
                                                                <MdOutlineEdit /><span className="ms-2">Edit post</span>
                                                            </MenuItem>
                                                        </Menu> */}
                                                            {/* <div onClick={() => gotoTrip(post.id)}>
                                                            <p className="caption">
                                                                <span className="username">{post.username}</span> {post.caption}
                                                            </p>
                                                            <span className="action">
                                                                <Avatar className="small-profile-photo" src={userData.profile_photo} />
                                                                <p className="dates">{post.start_date ? `${dayjs(post.start_date).format("DD MMM")} - ${dayjs(trip.end_date).format("DD MMM")}` : ""}</p>
                                                            </span>
                                                        </div> */}
                                                        </div>
                                                    ))
                                                ) : (
                                                    <div className="empty-container">
                                                        <p className="empty-message">
                                                            You don't have any {tab} yet.
                                                        </p>
                                                        {/* <button className="action-button blue"><MdAdd /> Start</button> */}
                                                    </div>
                                                )) : (
                                                    <div className="empty-container">
                                                        <p className="empty-message">
                                                            Login to see user posts.
                                                        </p>
                                                    </div>
                                                )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            }
            {isAuthenticated && (
                <ChatBubble
                    tripId="profile"
                    tripContext={{ destination: null }}
                    onPlaceRecommendations={() => { }}
                    userId={currentUserId}
                />
            )}
        </div>
    )
}