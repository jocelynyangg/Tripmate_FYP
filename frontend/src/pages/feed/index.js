import { useEffect, useState } from "react";
import axios from "axios";
import { buildCloudinaryUrl, getCloudinaryImageList } from "../../common/utils";
import { IoChatbubbleOutline, IoHeart, IoHeartOutline } from "react-icons/io5";
import { MdAdd, MdArrowBackIos, MdArrowForwardIos } from "react-icons/md";
import { Avatar, Chip, ImageList, ImageListItem, useMediaQuery } from "@mui/material";
import { useTheme } from '@mui/material/styles';
import "../../styles/user-feed.css";
import CreatePost from "../../components/feed/create-post";
import CustomDialog from "../../components/custom-dialog";
import { Link, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import CreatePostDetails from "../../components/feed/create-post-details";
import Snackbar from "../../components/snackbar";
import ViewPost from "../../components/feed/view-post";
import ExpandableDescription from "../../components/expandable-description";
import { FiLink, FiMapPin } from "react-icons/fi";
import DraftEmail from "../../components/affiliate/draft-email";
import dayjs from "dayjs";

export default function Feed() {
    const [posts, setPosts] = useState([]);
    const [hoverId, setHoverId] = useState(null);
    // const [openCreate, setOpenCreate] = useState(false);
    const navigate = useNavigate();
    const location = useLocation();
    const [post, setPost] = useState({ image: null, caption: "" });
    const [snackbar, setSnackbar] = useState({ open: false });
    // const [anchorEl, setAnchorEl] = useState(null);
    // const [tripIdToDelete, setTripIdToDelete] = useState(null);
    // const openAction = Boolean(anchorEl);
    const [openPost, setOpenPost] = useState(false);
    const [selectedPost, setSelectedPost] = useState(null);
    const [currentIndexes, setCurrentIndexes] = useState({});
    const [disableSubmit, setDisableSubmit] = useState(false);

    const isCreateOpen = location.pathname.startsWith("/feed/create");
    const isCreateDetailsOpen = location.pathname.startsWith("/feed/create/details");

    const [openEmail, setOpenEmail] = useState(false);
    const [email, setEmail] = useState({
        from: '',
        to: '',
        cc: '',
        subject: '',
        message: ''
    });
    // const [selectedPartner, setSelectedPartner] = useState(null);

    const user = JSON.parse(sessionStorage.getItem("user"));
    const isAgency = user?.role === "agency" || user?.group_id === 2;
    const isAuthenticated = user?.id || null;
    const theme = useTheme();

    const isXs = useMediaQuery(theme.breakpoints.down('sm'));
    const isSm = useMediaQuery(theme.breakpoints.between('sm', 'md', 'lg', 'xl', 'xxl'));
    const isMdUp = useMediaQuery(theme.breakpoints.up('xxl'));

    let cols = 3; // default desktop

    if (isXs) cols = 1;
    else if (isSm) cols = 2;
    else if (isMdUp) cols = 3;

    const handleCloseSnackbar = () => {
        setSnackbar(prev => ({ ...prev, open: false }));
    };

    const getAllPosts = () => {
        var endpoint = '/api/content/all';
        if (!isAuthenticated) {
            endpoint = '/api/content/public/all';
        }
        axios.get(endpoint)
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
            })
    }

    const createPost = () => {
        setDisableSubmit(true);
        const formData = new FormData();

        // Append the image separately (if it exists)
        if (Array.isArray(post.images)) {
            post.images.forEach((file) => {
                formData.append("images", file);
            });
        }

        // Append other post fields as JSON string
        formData.append(
            "post",
            JSON.stringify({
                caption: post.caption,
                location: post.location,
                trip_id: post.trip_id,
            })
        );

        axios.post("/api/content/create", formData, {
            headers: { "Content-Type": "multipart/form-data" },
            withCredentials: true
        })
            .then((res) => {
                if (res.data.success) {
                    navigate("/feed");
                    getAllPosts();
                }
            }).catch((err) => {
                console.error(err.response.data.msg);
                setSnackbar({ open: true, severity: "error", message: err.response.data.msg })
            }).finally(() => {
                setDisableSubmit(false);
            })
    }

    useEffect(() => {
        getAllPosts();
    }, []);

    useEffect(() => {
        setCurrentIndexes({});
    }, [post.id]);

    const getIndex = (postId, length) => {
        return Math.min(currentIndexes[postId] || 0, length - 1);
    };

    // const handleOpenAction = (e, id) => {
    //     e.stopPropagation();
    //     setAnchorEl(e.currentTarget);
    //     setTripIdToDelete(id);
    // };

    // const handleCloseAction = () => {
    //     setAnchorEl(null);
    // };

    // const handleDelete = (id) => {
    //     axios.post(`/api/content/delete/${id}`)
    //         .then(async (res) => {
    //             if (res.data.success) {
    //                 handleCloseAction();
    //                 setSnackbar({ open: true, severity: "success", message: res.data.msg, autoHideDuration: 5000 });
    //                 getAllPosts();
    //             }
    //         }).catch((err) => {
    //             setSnackbar({ open: true, severity: "error", message: err.response.data.msg, autoHideDuration: 5000 })
    //         })
    // };

    const viewPost = (post) => {
        setOpenPost(true);
        setSelectedPost(post);
    }

    const likePost = (id, is_liked) => {
        if (!is_liked) {
            axios.post(`/api/content/like/add/${id}`)
                .then((res) => {
                    if (res.data.success) {
                        getAllPosts();
                    }
                })
        } else {
            axios.post(`/api/content/like/remove/${id}`)
                .then((res) => {
                    if (res.data.success) {
                        getAllPosts();
                    }
                })
        }
    }

    const handleOpenEmail = (name, email) => {
        setOpenEmail(true);
        const message =
            `Hi ${name},

We hope you’re doing well!

${user.name} is interested in collaborating with you. They love your travel content and think it could be a great fit for their upcoming travel packages.

If you’re open to exploring this opportunity, you can reply directly to this email and your response will go through our platform, keeping your personal email private. Once you and ${user.name} agree to collaborate, affiliate links and packages can be set up on our website.

We’re excited to help connect creators like you with travel agencies to bring amazing experiences to your audience!

Best regards,
The Tripmate Team
${process.env.REACT_APP_URL}`;
        setEmail((prev) => ({
            ...prev,
            from: `Tripmate <${process.env.REACT_APP_EMAIL}>`,
            to: email,
            cc: user.email,
            subject: `Collaboration Opportunity with ${user.name}`,
            message
        }));
    }

    const handleEmailSuccess = (data) => {
        setOpenEmail(false);
        setSnackbar(data);
    }
    const handleEmailError = (data) => {
        setSnackbar(data);
    }

    const openUserAcc = (username) => {
        navigate(`/u/${username}`)
    }

    return (
        <div className="feed-main">
            <Snackbar
                open={snackbar.open}
                message={snackbar.message}
                severity={snackbar.severity}
                onClose={handleCloseSnackbar}
                autoHideDuration={snackbar.autoHideDuration}
            />
            <CustomDialog
                maxWidth="xl"
                open={openPost}
                onClose={() => setOpenPost(false)}
                closeIcon={false}
            >
                <div className="view-post">
                    <ViewPost post={selectedPost} likePost={likePost} refreshPost={getAllPosts} />
                </div>
            </CustomDialog>
            <CustomDialog
                maxWidth="md"
                open={openEmail}
                onClose={() => setOpenEmail(false)}
                closeIcon={true}
            >
                <DraftEmail email={email} setEmail={setEmail} onSuccess={handleEmailSuccess} onError={handleEmailError} />
            </CustomDialog>
            <div className="feed-header">
                <h1>Travel · Discover · Share</h1>
            </div>
            {isCreateOpen && (
                <CustomDialog
                    maxWidth="sm"
                    open
                    onClose={() => {
                        if (isCreateDetailsOpen) {
                            navigate("/feed/create");
                            setPost({ image: null, caption: '' });
                        } else {
                            navigate("/feed")
                        }
                    }}
                    closeIcon={!isCreateDetailsOpen}
                    specialAction={isCreateDetailsOpen ? { action: "Share" } : false}
                    headerText="Create New Post"
                    onSuccess={createPost}
                    disableSubmit={disableSubmit}
                >
                    <div className="create-post">
                        <Routes>
                            <Route path="/create" element={<CreatePost />} />
                            <Route path="/create/details" element={<CreatePostDetails post={post} setPost={setPost} />} />
                        </Routes>
                    </div>
                </CustomDialog>
            )}

            <div className="user-feed row gx-5">
                <div className="search-post">
                    {/* {(isAuthenticated && !isAgency) &&
                        <button className="action-button blue float-end" onClick={() => navigate("/feed/create")}><MdAdd />Add new Post</button>
                    } */}
                </div>
                <ImageList variant="masonry" cols={cols} gap={25}>
                    {posts.map((post, i) => (
                        <ImageListItem key={i}>
                            <div className="post" key={i}>
                                <div className="d-flex justify-content-between align-items-center">
                                    <div className="header" onClick={() => openUserAcc(post.username)}>
                                        <Avatar
                                            src={post?.profile_photo}
                                            variant="circular"
                                            sx={{ width: 40, height: 40, marginRight: '10px', cursor: 'pointer' }}
                                        />
                                        <span className="name">
                                            {post.name}
                                            <span className="sponsored">{dayjs(post.created_date).format("DD MMMM YYYY")}</span>
                                            <span className="sponsored">{post.is_sponsored === 1 ? "Sponsored" : null}</span>
                                        </span>
                                    </div>
                                    <div>
                                        {isAgency &&
                                            <button className="btn-secondary" onClick={() => handleOpenEmail(post.name, post.email)}>Message</button>
                                        }
                                    </div>
                                    {/* <div className="feed-action">
                                <span className="feed-dropdown"
                                    onClick={(e) => handleOpenAction(e, post.id)}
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
                                    <MenuItem onClick={() => handleDelete(tripIdToDelete)} className="delete-feed">
                                        <MdDeleteOutline /><span className="ms-2">Delete post</span>
                                    </MenuItem>
                                    <MenuItem>
                                        <MdOutlineEdit /><span className="ms-2">Edit post</span>
                                    </MenuItem>
                                    <MenuItem>
                                        <MdOutlineShare /><span className="ms-2">Share</span>
                                    </MenuItem>
                                </Menu>
                            </div> */}
                                </div>

                                <div className="image-container">
                                    {post.images?.length > 0 && (() => {
                                        const index = getIndex(post.id, post.images.length);
                                        const currentFile = post.images[index];

                                        const next = (e) => {
                                            e.stopPropagation();
                                            setCurrentIndexes(prev => ({
                                                ...prev,
                                                [post.id]: index < post.images.length - 1 ? index + 1 : index
                                            }));
                                        };

                                        const prev = (e) => {
                                            e.stopPropagation();
                                            setCurrentIndexes(prev => ({
                                                ...prev,
                                                [post.id]: index > 0 ? index - 1 : index
                                            }));
                                        }

                                        return (
                                            <div className="post-container">
                                                <div
                                                    className={`post-preview-image ${!isAuthenticated ? "disabled" : ""}`}
                                                    onClick={isAuthenticated ? () => viewPost(post) : null}
                                                >
                                                    {post.location && <Chip className="location" icon={<FiMapPin />} label={post.location} />}
                                                    {/* {post.images.length > 1 && index > 0 && (
                                                        <button onClick={prev} className="prev-button">
                                                            <MdArrowBackIos />
                                                        </button>
                                                    )}

                                                    {post.images.length > 1 && index < post.images.length - 1 && (
                                                        <button onClick={next} className="next-button">
                                                            <MdArrowForwardIos />
                                                        </button>
                                                    )} */}
                                                    {currentFile.media_type === "image" ? (
                                                        <img
                                                            src={currentFile.media_url}
                                                            alt="preview"
                                                            className="post-image"
                                                        />
                                                    ) : (
                                                        <video controls muted
                                                            src={currentFile.media_url}
                                                            className="post-image"
                                                        />
                                                    )}
                                                    {post.images.length > 1 && (
                                                        <div className="feed-dots-container">
                                                            {post.images.map((_, i) => (
                                                                <span
                                                                    key={i}
                                                                    className={`dot ${i === index ? "active" : ""}`}
                                                                />
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        )
                                    })()}

                                    {/* <img className="post-image" src={post.cover_image_url} /> */}
                                </div>
                                <div className="attachments">
                                    {post.trip_planner &&
                                        <Link to={`/trip/public/view/${post.trip_id}`} target="_blank">
                                            <Chip icon={<FiLink />} label={post.trip_planner} />
                                        </Link>
                                    }
                                </div>
                                {isAuthenticated ? (
                                    <div className="action">
                                        <span
                                            onClick={() => likePost(post.id, post.is_liked)}
                                            key={post.id}
                                            onMouseEnter={() => setHoverId(post.id)}
                                            onMouseLeave={() => setHoverId(null)}
                                        >
                                            {post.is_liked ? (
                                                <IoHeart
                                                    color="red"
                                                    style={{
                                                        transition: "transform 0.2s",
                                                        transform: hoverId === post.id ? "scale(1.1)" : "scale(1)"
                                                    }}
                                                />
                                            ) : (
                                                <IoHeartOutline
                                                    style={{
                                                        transition: "transform 0.2s",
                                                        transform: hoverId === post.id ? "scale(1.1)" : "scale(1)"
                                                    }}
                                                />
                                            )}
                                            {post.like_count}
                                        </span>
                                        <span onClick={() => viewPost(post)}>
                                            <IoChatbubbleOutline className="comment" />{post.comment_count}
                                        </span>
                                    </div>
                                ) : (
                                    <div className="action">
                                        <span key={post.id}>
                                            <IoHeartOutline onClick={() => setSnackbar({ open: true, severity: "info", message: "Login required.", autoHideDuration: 5000 })} />
                                            {post.like_count}
                                        </span>
                                        <span onClick={() => setSnackbar({ open: true, severity: "info", message: "Login required.", autoHideDuration: 5000 })}>
                                            <IoChatbubbleOutline className="comment" />{post.comment_count}
                                        </span>
                                    </div>
                                )}
                                <ExpandableDescription text={post.caption} />
                            </div>
                        </ImageListItem>

                    ))}
                </ImageList>
                {(isAuthenticated && !isAgency) &&
                    <div>
                        <a className="add-float" onClick={() => navigate("/feed/create")}>
                            <div className="add-button">
                                <div className="icon-wrapper">
                                    <MdAdd className="add-icon" />
                                </div>
                                <span className="add-text">Create new post</span>
                            </div>
                        </a>
                    </div>
                }
                {/* {posts.map((post, i) => (
                    <div className="post col-xl-4 col-lg-6 col-sm-12 col-12" key={i}>
                        <div className="d-flex justify-content-between align-items-center">
                            <div className="header">
                                <Avatar
                                    src={post?.profile_photo}
                                    variant="circular"
                                    sx={{ width: 40, height: 40, marginRight: '10px', cursor: 'pointer' }}
                                />
                                <span className="name">
                                    {post.name}
                                    <span className="sponsored">{post.is_sponsored === 1 ? "Sponsored" : null}</span>
                                </span>
                            </div>
                            <div>
                                {isAgency &&
                                    <button className="btn-secondary" onClick={() => handleOpenEmail(post.name, post.email)}>Message</button>
                                }
                            </div>
                            {/* <div className="feed-action">
                                <span className="feed-dropdown"
                                    onClick={(e) => handleOpenAction(e, post.id)}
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
                                    <MenuItem onClick={() => handleDelete(tripIdToDelete)} className="delete-feed">
                                        <MdDeleteOutline /><span className="ms-2">Delete post</span>
                                    </MenuItem>
                                    <MenuItem>
                                        <MdOutlineEdit /><span className="ms-2">Edit post</span>
                                    </MenuItem>
                                    <MenuItem>
                                        <MdOutlineShare /><span className="ms-2">Share</span>
                                    </MenuItem>
                                </Menu>
                            </div> 
                        </div>

                        <div className="image-container">
                            {post.images?.length > 0 && (() => {
                                const index = getIndex(post.id, post.images.length);
                                const currentFile = post.images[index];

                                const next = (e) => {
                                    e.stopPropagation();
                                    setCurrentIndexes(prev => ({
                                        ...prev,
                                        [post.id]: index < post.images.length - 1 ? index + 1 : index
                                    }));
                                };

                                const prev = (e) => {
                                    e.stopPropagation();
                                    setCurrentIndexes(prev => ({
                                        ...prev,
                                        [post.id]: index > 0 ? index - 1 : index
                                    }));
                                }

                                return (
                                    <div className="preview-container">
                                        <div
                                            className={`preview-image ${!isAuthenticated ? "disabled" : ""}`}
                                            onClick={isAuthenticated ? () => viewPost(post) : null}
                                        >
                                            {post.images.length > 1 && index > 0 && (
                                                <button onClick={prev} className="prev-button">
                                                    <MdArrowBackIos />
                                                </button>
                                            )}

                                            {post.images.length > 1 && index < post.images.length - 1 && (
                                                <button onClick={next} className="next-button">
                                                    <MdArrowForwardIos />
                                                </button>
                                            )}
                                            {currentFile.media_type === "image" ? (
                                                <img
                                                    src={currentFile.media_url}
                                                    alt="preview"
                                                    className="post-image"
                                                />
                                            ) : (
                                                <video controls muted
                                                    src={currentFile.media_url}
                                                    className="post-image"
                                                />
                                            )}
                                            {post.images.length > 1 && (
                                                <div className="feed-dots-container">
                                                    {post.images.map((_, i) => (
                                                        <span
                                                            key={i}
                                                            className={`dot ${i === index ? "active" : ""}`}
                                                        />
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )
                            })()}

                            {/* <img className="post-image" src={post.cover_image_url} />
                        </div>
                        <div className="attachments">
                            {post.trip_planner &&
                                <Link to={`/trip/public/view/${post.trip_id}`} target="_blank">
                                    <Chip icon={<FiLink />} label={post.trip_planner} />
                                </Link>
                            }
                            {post.location && <Chip icon={<FiMapPin />} label={post.location} />}
                        </div>
                        {isAuthenticated ? (
                            <div className="action">
                                <span
                                    onClick={() => likePost(post.id, post.is_liked)}
                                    key={post.id}
                                    onMouseEnter={() => setHoverId(post.id)}
                                    onMouseLeave={() => setHoverId(null)}
                                >
                                    {post.is_liked ? (
                                        <IoHeart
                                            color="red"
                                            style={{
                                                transition: "transform 0.2s",
                                                transform: hoverId === post.id ? "scale(1.1)" : "scale(1)"
                                            }}
                                        />
                                    ) : (
                                        <IoHeartOutline
                                            style={{
                                                transition: "transform 0.2s",
                                                transform: hoverId === post.id ? "scale(1.1)" : "scale(1)"
                                            }}
                                        />
                                    )}
                                    {post.like_count}
                                </span>
                                <span onClick={() => viewPost(post)}>
                                    <IoChatbubbleOutline className="comment" />{post.comment_count}
                                </span>
                            </div>
                        ) : (
                            <div className="action">
                                <span key={post.id}>
                                    <IoHeartOutline onClick={() => setSnackbar({ open: true, severity: "info", message: "Login required.", autoHideDuration: 5000 })} />
                                    {post.like_count}
                                </span>
                                <span onClick={() => setSnackbar({ open: true, severity: "info", message: "Login required.", autoHideDuration: 5000 })}>
                                    <IoChatbubbleOutline className="comment" />{post.comment_count}
                                </span>
                            </div>
                        )}
                        <ExpandableDescription text={post.caption} />
                    </div>
                ))} */}

            </div>
        </div>
    )
}