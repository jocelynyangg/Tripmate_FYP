import { useEffect, useState } from "react";
import "../../styles/user-feed.css";
import { Avatar, Menu, MenuItem } from "@mui/material";
import { MdArrowBackIos, MdArrowForwardIos, MdDeleteOutline, MdMoreHoriz, MdOutlineEdit } from "react-icons/md";
import dayjs from "dayjs";
import axios from "axios";
import { buildCloudinaryUrl, getCloudinaryImageList, getCurrentUser } from "../../common/utils";
import { ParseText } from "../expandable-description";
import { IoHeart, IoHeartOutline } from "react-icons/io5";
import CustomDialog from "../custom-dialog";
import CreatePostDetails from "./create-post-details";
import Snackbar from "../snackbar";

export default function ViewPost({ post, likePost, allowEdit = false, onClose, refreshPost, onPostUpdated }) {
    const [snackbar, setSnackbar] = useState({ open: false });
    const [comment, setComment] = useState({ content_id: post?.id, comment: '' })
    const [comments, setComments] = useState([]);
    const [hoverId, setHoverId] = useState(null);
    const [currentPost, setCurrentPost] = useState(post);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [postAnchorEl, setPostAnchorEl] = useState(null);
    const openAction = Boolean(postAnchorEl);
    const [postIdToDelete, setPostIdToDelete] = useState(null);
    const [openEdit, setOpenEdit] = useState(false);
    const [selectedPost, setSelectedPost] = useState(post);
    const [user, setUser] = useState({});
    const [isLandscape, setIsLandscape] = useState(true);

    const handleCloseSnackbar = () => {
        setSnackbar(prev => ({ ...prev, open: false }));
    };

    const fetchCurrentUser = async () => {
        const user = await getCurrentUser();
        setUser(user);
    }

    const fetchPostComments = () => {
        axios.get(`/api/content/comment/all/${currentPost.id}`)
            .then(async (res) => {
                if (res.data.success) {
                    var data = res.data.data;
                    data = await getCloudinaryImageList(data);
                    setComments(data);
                    if (refreshPost) refreshPost();
                }
            })
    }

    const fetchPostDetails = () => {
        axios.get(`/api/content/get/${currentPost.id}`)
            .then(async (res) => {
                if (res.data.success) {
                    const data = res.data.data;
                    const postWithImages = {
                        ...data,
                        profile_photo: buildCloudinaryUrl(data.profile_photo, "image"),
                        images: data.images.map(img => ({
                            ...img,
                            media_url: buildCloudinaryUrl(img.media_url, img.media_type)
                        }))
                    }
                    setCurrentPost(postWithImages);
                    setSelectedPost(postWithImages);
                    setCurrentIndex(0);

                    onPostUpdated?.(postWithImages);
                }
            })
    }

    useEffect(() => {
        if (post) {
            setCurrentPost(post);
            setComment({ content_id: currentPost.id, comment: "" });
            fetchPostComments();
            fetchCurrentUser();
        }
    }, [post]);

    const addComment = () => {
        axios.post('/api/content/comment/add', { comment })
            .then((res) => {
                if (res.data.success) {
                    fetchPostComments();
                    setComment(prev => ({
                        ...prev,
                        comment: '',
                    }));
                }
            })
    }

    const handleChange = (e) => {
        const { name, value } = e.target;
        setComment(prev => ({
            ...prev,
            [name]: value,
        }));
    };

    const handleLike = async () => {
        await likePost(currentPost.id, currentPost.is_liked);

        setCurrentPost(prev => {
            const isLikedNow = !prev.is_liked;
            const likeCount = Number(prev.like_count);
            return {
                ...prev,
                is_liked: isLikedNow,
                like_count: isLikedNow ? likeCount + 1 : likeCount - 1
            };
        });
    };

    const handleOpenAction = (e, id) => {
        e.stopPropagation();
        setPostAnchorEl(e.currentTarget);
        setPostIdToDelete(id);
    };

    const handleCloseAction = () => {
        setPostAnchorEl(null);
    };

    const handleDelete = () => {
        axios.post(`/api/content/delete/${postIdToDelete}`)
            .then(async (res) => {
                if (res.data.success) {
                    handleCloseAction();
                    setSnackbar({ open: true, severity: "success", message: res.data.msg, autoHideDuration: 5000 });
                    if (onClose) onClose();
                    if (refreshPost) refreshPost();
                }
            }).catch((err) => {
                setSnackbar({ open: true, severity: "error", message: err.response.data.msg, autoHideDuration: 5000 })
            })
    };

    const handleOpenEditPost = (postData) => {
        setSelectedPost({ ...postData, oldImages: postData.images });
        setOpenEdit(true);
        handleCloseAction();
    }

    const editPost = () => {
        const formData = new FormData();
        const post = selectedPost;

        if (Array.isArray(post.images)) {
            post.images.forEach((file) => {
                formData.append("images", file);
            });
        }

        formData.append(
            "post",
            JSON.stringify({
                caption: post.caption,
                location: post.location,
                trip_id: post.trip_id,
                old_images: post.oldImages
            })
        );

        axios.post(`/api/content/update/${Number(currentPost.id)}`, formData, {
            headers: { "Content-Type": "multipart/form-data" },
            withCredentials: true
        })
            .then((res) => {
                if (res.data.success) {
                    setSnackbar({ open: true, message: res.data.msg, severity: "success", autoHideDuration: 5000 });
                    setOpenEdit(false);
                    fetchPostDetails();
                }
            }).catch((err) => {
                setSnackbar({ open: true, severity: "error", message: err.response.data.msg, autoHideDuration: 5000 })
            })
    }

    return (
        <div className="post">
            {/* <div className="image-container">
                <img src={currentPost.cover_image_url} />
            </div> */}
            <Snackbar
                open={snackbar.open}
                message={snackbar.message}
                severity={snackbar.severity}
                onClose={handleCloseSnackbar}
            />
            <CustomDialog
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
            </CustomDialog>
            <div className="image-container">
                {currentPost.images?.length > 0 && (() => {
                    const index = Math.min(currentIndex, currentPost.images.length - 1);
                    const currentFile = currentPost.images[index];

                    const next = (e) => {
                        e.stopPropagation();
                        setCurrentIndex((prev) =>
                            prev < currentPost.images.length - 1 ? prev + 1 : prev
                        );
                    };

                    const prev = (e) => {
                        e.stopPropagation();
                        setCurrentIndex((prev) =>
                            prev > 0 ? prev - 1 : prev
                        );
                    }

                    return (
                        <div className="preview-container">
                            <div>
                                {currentPost.images.length > 1 && currentIndex > 0 && (
                                    <button onClick={prev} className="prev-button">
                                        <MdArrowBackIos />
                                    </button>
                                )}

                                {currentPost.images.length > 1 && currentIndex < currentPost.images.length - 1 && (
                                    <button onClick={next} className="next-button">
                                        <MdArrowForwardIos />
                                    </button>
                                )}
                                {currentFile.media_type === "image" ? (
                                    <img
                                        src={currentFile.media_url}
                                        alt="preview"
                                        className={`post-image ${isLandscape ? "landscape" : "portrait"}`}
                                        onLoad={(e) => {
                                            const { naturalWidth, naturalHeight } = e.target;
                                            console.log(naturalHeight, naturalWidth)
                                            setIsLandscape(naturalWidth >= naturalHeight);
                                        }}
                                    />
                                ) : (
                                    <video controls
                                        src={currentFile.media_url}
                                        className={`post-image ${isLandscape ? "landscape" : "portrait"}`}
                                        onLoad={(e) => {
                                            const { naturalWidth, naturalHeight } = e.target;
                                            console.log(naturalHeight, naturalWidth)
                                            setIsLandscape(naturalWidth >= naturalHeight);
                                        }}
                                    />
                                )}
                                {currentPost.images.length > 1 && (
                                    <div className="feed-dots-container">
                                        {currentPost.images.map((_, index) => (
                                            <span
                                                key={index}
                                                className={`dot ${index === currentIndex ? "active" : ""}`}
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
            <div className="content">
                <div className="header">
                    <div className="d-flex align-items-start caption">
                        <Avatar src={currentPost.profile_photo} className="me-3" />
                        <div className="caption-container">
                            <span className="description">
                                <b className="me-2">{currentPost.name}</b>
                                {ParseText(currentPost.caption)}
                            </span>
                            <span className="comment-date">{dayjs(currentPost.created_date).format("DD MMMM YYYY")}</span>
                        </div>
                    </div>
                    {allowEdit &&
                        <div>
                            {currentPost.username === user.username && (
                                <span className="dropdown"
                                    onClick={(e) => handleOpenAction(e, currentPost.id)}
                                    aria-label="more"
                                    id="long-button"
                                    aria-controls={openAction ? 'long-menu' : undefined}
                                    aria-expanded={openAction ? 'true' : undefined}
                                    aria-haspopup="true"
                                >
                                    <MdMoreHoriz />
                                </span>
                            )}
                            <Menu
                                id="long-menu"
                                anchorEl={postAnchorEl}
                                open={openAction}
                                onClose={handleCloseAction}
                                slotProps={{
                                    paper: {
                                        style: {
                                            width: '20ch',
                                        },
                                    },
                                    list: {
                                        'aria-labelledby': 'long-button',
                                    },
                                }}
                            >
                                <MenuItem onClick={() => handleOpenEditPost(currentPost)}>
                                    <MdOutlineEdit /><span className="ms-2">Edit post</span>
                                </MenuItem>
                                <MenuItem onClick={handleDelete} className="delete">
                                    <MdDeleteOutline /><span className="ms-2">Delete post</span>
                                </MenuItem>
                            </Menu>
                        </div>
                    }
                </div>
                <div className="comments">
                    {/* <div className="comment">
                        <Avatar src={post.profile_photo} className="me-3" />
                        <span>
                            <b className="me-2">{post.name}</b>{post.caption} <br />
                            <span className="date">{dayjs(post.created_date).format("DD MMMM YYYY")}</span>
                        </span>
                    </div> */}
                    {comments.map((com, i) => (
                        <div className="comment">
                            <Avatar src={com.profile_photo} className="me-3" />
                            <span className="caption-container">
                                <span><b className="me-2">{com.name}</b>{com.comment}</span>
                                <span className="comment-date">{dayjs(com.created_date).format("DD MMMM YYYY")}</span>
                            </span>
                        </div>
                    ))}

                </div>
                <div>
                    <div className="like">
                        {likePost &&
                            <span
                                onClick={handleLike}
                                className="like-post"
                                key={currentPost.id}
                                onMouseEnter={() => setHoverId(currentPost.id)}
                                onMouseLeave={() => setHoverId(null)}
                            >
                                {currentPost.is_liked ? (
                                    <IoHeart
                                        color="red"
                                        fontSize={25}
                                        style={{
                                            transition: "transform 0.2s",
                                            transform: hoverId === currentPost.id ? "scale(1.1)" : "scale(1)"
                                        }}
                                    />
                                ) : (
                                    <IoHeartOutline
                                        fontSize={25}
                                        style={{
                                            transition: "transform 0.2s",
                                            transform: hoverId === currentPost.id ? "scale(1.1)" : "scale(1)"
                                        }}
                                    />
                                )}
                            </span>
                        }
                        <span className="count">{currentPost.like_count}
                            {currentPost.likeCount > 1 ? " likes" : " like"}
                        </span>
                    </div>

                    <div className="add-comment">
                        <input placeholder="Add a comment..." name="comment" value={comment.comment} onChange={handleChange} />
                        {comment.comment !== "" ?
                            <button className="text-button" onClick={addComment}>Post</button>
                            :
                            <button className="text-button disabled">Post</button>
                        }
                    </div>
                </div>
            </div>
        </div>
    );
};
