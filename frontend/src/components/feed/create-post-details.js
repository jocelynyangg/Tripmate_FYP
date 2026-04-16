import { Avatar, InputAdornment, TextField } from "@mui/material";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { getCurrentUser } from "../../common/utils";
import { FiCheckCircle, FiImage, FiLink, FiMapPin } from "react-icons/fi";
import { BiExpandAlt } from "react-icons/bi";
import CustomDialog from "../custom-dialog";
import axios from "axios";
import { MdArrowBackIos, MdArrowForwardIos, MdDelete, MdSearch } from "react-icons/md";
import Snackbar from "../snackbar";
import dayjs from "dayjs";
import RearrangeImagesModal from "./rearrange-images";

export default function CreatePostDetails({ post, setPost, isCreate = 1 }) {
    const { state } = useLocation();
    const fileInputRef = useRef(null);
    const navigate = useNavigate();
    const locationInputRef = useRef(null);
    const [profilePhoto, setProfilePhoto] = useState(null);
    const [username, setUsername] = useState(null);
    const [planners, setPlanners] = useState([]);
    const [allPlanners, setAllPlanners] = useState([]);
    const [openPlanner, setOpenPlanner] = useState(false);
    const [selectedPlannerId, setSelectedPlannerId] = useState(null);
    const [showLocation, setShowLocation] = useState(false);
    const [files, setFiles] = useState(state?.files || []);
    const [oldImages, setOldImages] = useState(post.oldImages || []);
    const [snackbar, setSnackbar] = useState({ open: false });
    const [modalOpen, setModalOpen] = useState(false);
    const [objectFit, setObjectFit] = useState("cover");
    const allImages = [
        ...oldImages.map(img => ({
            ...img,
            isOld: true,
            src: img.media_url
        })),
        ...files.map(file => ({
            file,
            isOld: false,
            preview: URL.createObjectURL(file),
            src: URL.createObjectURL(file)
        }))
    ];
    // const [value, setValue] = useState("");
    // const [showUsers, setShowUsers] = useState(false);
    // const [query, setQuery] = useState("");
    // const [users, setUsers] = useState([]);
    // const textareaRef = useRef(null);
    // const mirrorRef = useRef(null);
    // const [caretPos, setCaretPos] = useState({ top: 0, left: 0 });

    const [currentIndex, setCurrentIndex] = useState(0);

    const currentFile = allImages[currentIndex];

    const handleCloseSnackbar = () => {
        setSnackbar(prev => ({ ...prev, open: false }));
    };

    useEffect(() => {
        const fetchData = async () => {
            if (!files.length && isCreate) {
                navigate("/feed/create");
                return;
            }

            const curUser = await getCurrentUser();
            if (curUser) {
                setProfilePhoto(curUser.profile);
                setUsername(curUser.name);
            }
        };

        fetchData();
        setPost(prev => ({
            ...prev,
            images: files,
            oldImages: oldImages
        }));
    }, [files, oldImages, navigate]);

    useEffect(() => {
        return () => {
            allImages.forEach(img => {
                if (!img.isOld && img.src) {
                    URL.revokeObjectURL(img.src);
                }
            });
        };
    }, [files]);

    const next = () => {
        setCurrentIndex((prev) => (prev + 1) % allImages.length);
    };

    const prev = () => {
        setCurrentIndex((prev) =>
            prev === 0 ? allImages.length - 1 : prev - 1
        );
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setPost(prev => ({
            ...prev,
            [name]: value,
        }));

        // setValue(value);

        // const match = value.match(/@(\w*)$/);
        // if (match) {
        //     setQuery(match[1]);
        //     setShowUsers(true);
        // } else {
        //     setShowUsers(false);
        // }
    };

    const handleOpenPlanner = () => {
        setOpenPlanner(true);
        getPlanners();
    }

    const getPlanners = () => {
        axios.get("/api/trip/u/get", { withCredentials: true })
            .then((res) => {
                if (res.data.success) {
                    const data = res.data.data;
                    setPlanners(data);
                    setAllPlanners(res.data.data);
                }
            }).catch((err) => {
                console.error(err.response.data.msg);
            })
    }

    const handleSelectPlanner = () => {
        if (!selectedPlannerId) return;
        const trip = planners.find(x => x.id === selectedPlannerId);
        setPost(prev => ({
            ...prev,
            trip_id: selectedPlannerId,
            trip_title: trip.title
        }));
        setOpenPlanner(false);
    };

    const removePostDetail = (type) => {
        if (type === "planner") {
            setSelectedPlannerId(null);
            setPost(prev => ({
                ...prev,
                trip_id: null,
                trip_title: null,
            }));
        } else if (type === "location") {
            setPost(prev => ({
                ...prev,
                location: null
            }));
            locationInputRef.current?.blur();
        }
    }

    useEffect(() => {
        if (showLocation && locationInputRef.current) {
            locationInputRef.current.focus();
        }
    }, [showLocation]);

    const handlePlaceChange = () => {
        if (!window.google || !locationInputRef.current) return;

        const autocomplete = new window.google.maps.places.Autocomplete(
            locationInputRef.current,
            { types: ["(regions)"] }
        );
        autocomplete.addListener("place_changed", () => {
            const place = autocomplete.getPlace();
            if (!place?.formatted_address) return;

            setPost(prev => ({
                ...prev,
                location: place.formatted_address,
            }));
            locationInputRef.current?.blur();
        });
    };

    const addMoreImages = (e) => {
        const selectedFiles = Array.from(e.target.files);
        if (!selectedFiles.length) return;

        const newImages = selectedFiles.filter(f => f.type.startsWith("image/"));
        const newVideos = selectedFiles.filter(f => f.type.startsWith("video/"));

        const existingImages = allImages.filter(f => f.file?.type ? f.file.type.startsWith("image/") : f.media_type === "image");
        const existingVideos = allImages.filter(f => f.file?.type ? f.file.type.startsWith("video/") : f.media_type === "video");

        if ((existingImages.length || newImages.length) && (existingVideos.length || newVideos.length)) {
            setSnackbar({ open: true, severity: "error", message: "Please select either images or a single video, not both." });
            e.target.value = "";
            return;
        }

        if (existingVideos.length + newVideos.length > 1) {
            setSnackbar({ open: true, severity: "error", message: "You can upload only one video." });
            e.target.value = "";
            return;
        }

        const updatedFiles = [...files, ...selectedFiles];
        setFiles(updatedFiles);
        setCurrentIndex(oldImages.length + updatedFiles.length - 1);
        e.target.value = "";
    };

    const removeCurrentImage = () => {
        const current = allImages[currentIndex];
        if (current.isOld) {
            setOldImages(prev => prev.filter(img => img.id !== current.id));
        } else {
            const fileIndex = currentIndex - oldImages.length;
            setFiles(prev => prev.filter((_, i) => i !== fileIndex));
        }

        setCurrentIndex(prev =>
            Math.max(0, prev - 1)
        );
    }

    // useEffect(() => {
    //     axios.get("/api/users/no_admin")
    //         .then(async res => {
    //             if (res.data.success) {
    //                 const data = res.data.data;
    //                 const user = await getCloudinaryImageList(data);
    //                 setUsers(user)

    //             }
    //         }
    //         );
    // }, []);

    // const filteredUsers = users?.filter(u =>
    //     u.username.toLowerCase().includes(query.toLowerCase())
    // );

    // const selectUser = (username) => {
    //     const newText = value.replace(/@(\w*)$/, `@${username} `);
    //     setValue(newText);
    //     setShowUsers(false);
    // };

    // const updateCaret = () => {
    //     const textarea = textareaRef.current;
    //     const mirror = mirrorRef.current;

    //     const caretIndex = textarea.selectionStart;
    //     const text = textarea.value;

    //     mirror.innerHTML =
    //         text.substring(0, caretIndex)
    //             .replace(/\n/g, "<br/>")
    //             .replace(/ /g, "&nbsp;") +
    //         `<span id="caret-marker"></span>`;

    //     const marker = mirror.querySelector("#caret-marker");
    //     const markerRect = marker.getBoundingClientRect();
    //     const mirrorRect = mirror.getBoundingClientRect();

    //     const lineHeight = parseInt(
    //         window.getComputedStyle(textarea).lineHeight,
    //         18
    //     );

    //     setCaretPos({
    //         top: markerRect.top - mirrorRect.top,
    //         left: markerRect.left - mirrorRect.left,
    //         lineHeight
    //     });
    // };

    const searchPlanner = (e) => {
        const keyword = e.target.value.toLowerCase();

        if (!keyword) {
            setPlanners(allPlanners);
            return;
        }

        const filtered = allPlanners.filter((planner) =>
            planner.name?.toLowerCase().includes(keyword) ||
            planner.title?.toLowerCase().includes(keyword) ||
            planner.destination?.toLowerCase().includes(keyword)
        );

        setPlanners(filtered);
    }


    if (!files && isCreate) return null;

    return (
        <div className="details">
            <Snackbar
                open={snackbar.open}
                message={snackbar.message}
                severity={snackbar.severity}
                onClose={handleCloseSnackbar}
            />
            <CustomDialog
                maxWidth="md"
                open={openPlanner}
                onClose={() => setOpenPlanner(false)}
                closeIcon={false}
                specialAction={{ action: "Select" }}
                headerText="Select Trip Planner"
                onSuccess={handleSelectPlanner}
            >
                <div className="select-planner">
                    <TextField
                        className="search-input col-12"
                        placeholder="Search Planner"
                        variant="standard"
                        slotProps={{
                            input: {
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <MdSearch />
                                    </InputAdornment>
                                ),
                            },
                        }}
                        onInput={searchPlanner}
                    />
                    <div className="row">
                        {planners.map((planner, i) => {
                            const isSelected = planner.id === selectedPlannerId;

                            return (
                                <div
                                    className={`planner ${isSelected ? "selected" : ""} col-md-6 col-12`}
                                    onClick={() => setSelectedPlannerId(prev => prev === planner.id ? null : planner.id)}
                                >
                                    <label
                                        className="circle-checkbox"
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={isSelected}
                                            onChange={() => setSelectedPlannerId(prev => prev === planner.id ? null : planner.id)}
                                        />
                                        <span className="checkmark" />
                                    </label>
                                    <img className={`planner-image ${isSelected ? "selected" : ""} col-md-6 col-12`} src={planner.image} />
                                    <span className="planner-title">{planner.title}</span> <br />
                                    <span className="planner-date">{dayjs(planner.start_date).format("DD MMM")} to {dayjs(planner.end_date).format("DD MMM")}</span>
                                </div>
                            )
                        })}
                    </div>

                </div>
            </CustomDialog>
            <RearrangeImagesModal
                open={modalOpen}
                onClose={() => setModalOpen(false)}
                oldImages={oldImages}
                files={files}
                setOldImages={setOldImages}
                setFiles={setFiles}
            />
            <div className="preview-container">
                <div className="preview-image">
                    <span className="arrange">
                        <a onClick={() => setModalOpen(true)}>Rearrange Images</a>

                    </span>
                    {allImages.length > 1 && currentIndex > 0 && (
                        <button onClick={prev} className="prev-button">
                            <MdArrowBackIos />
                        </button>
                    )}

                    {allImages.length > 1 && currentIndex < allImages.length - 1 && (
                        <button onClick={next} className="next-button">
                            <MdArrowForwardIos />
                        </button>
                    )}

                    {allImages.length > 1 && (
                        <button
                            className="remove-button"
                            onClick={removeCurrentImage}
                            title="Remove image"
                        >
                            <MdDelete />
                        </button>
                    )}

                    <button
                        className="expand-button"
                        onClick={() => setObjectFit(prev => (prev === "cover" ? "contain" : "cover"))}
                        title="Expand image"
                    >
                        <BiExpandAlt />
                    </button>

                    {currentFile?.src && (currentFile.file?.type.startsWith("image/") || currentFile.media_type === "image")
                        ? (
                            <img
                                src={currentFile.src}
                                alt="preview"
                                className="preview-image"
                                style={{ objectFit: `${objectFit}` }}
                            />
                        ) : (
                            <video controls src={currentFile.src} style={{ objectFit: `${objectFit}` }} />
                        )}
                </div>

                {allImages.length > 1 && (
                    <div className="dots-container">
                        {allImages.map((_, index) => (
                            <span
                                key={index}
                                className={`dot ${index === currentIndex ? "active" : ""}`}
                            />
                        ))}
                    </div>
                )}
            </div>

            <span className="profile">
                <Avatar src={profilePhoto} />
                {username}
            </span>

            <div className="mention-container">
                <textarea
                    // ref={textareaRef}
                    placeholder="Write something..."
                    rows={5}
                    name="caption"
                    value={post.caption ?? ""}
                    onChange={handleChange}
                // onInput={updateCaret}
                />
                {/* <div ref={mirrorRef} className="textarea-mirror" />
                {showUsers && filteredUsers.length > 0 && (
                    <div className="mention-list"
                        style={{
                            top: caretPos.top + caretPos.lineHeight,
                            left: caretPos.left
                        }}
                    >
                        {filteredUsers.map(user => (
                            <div
                                key={user.id}
                                className="mention-item"
                                onClick={() => selectUser(user.username)}
                            >
                                <Avatar className="mention-avatar" src={user.profile_photo} />
                                <span className="mention-username">
                                    @{user.username}
                                </span>
                            </div>
                        ))}
                    </div>
                )} */}
            </div>

            <div className="actions">
                <ul>
                    {!post.trip_id ? (
                        <li onClick={handleOpenPlanner}><FiLink />Add Trip Planner</li>
                    ) :
                        <li className="selected-planner">
                            <span onClick={handleOpenPlanner}>
                                <FiCheckCircle color="green" />{post.trip_title || post.trip_planner}
                            </span>
                            <a onClick={() => removePostDetail("planner")} className="delete">Remove</a>
                        </li>
                    }

                    {showLocation ? (
                        <input
                            ref={locationInputRef}
                            type="text"
                            placeholder="Add Location"
                            className="location-input"
                            name="location"
                            value={post.location}
                            onChange={handleChange}
                            onFocus={handlePlaceChange}
                            onBlur={() => setShowLocation(false)}
                        />
                    ) : (
                        (post.location !== "" && post.location !== null && post.location) ?
                            <li className="selected-location" onClick={() => setShowLocation(true)}><FiMapPin />
                                {post.location}
                                <a onClick={() => removePostDetail("location")} className="delete">Remove</a>
                            </li>
                            :
                            <li onClick={() => setShowLocation(true)}><FiMapPin />Add Location</li>
                    )}
                    {allImages.length === 0 ||
                        (!allImages[0].file?.type
                            ? allImages[0].media_type !== "video"
                            : !allImages[0].file.type.startsWith("video/")) && (
                            <li onClick={() => fileInputRef.current.click()}>
                                <FiImage /> Add Image
                            </li>
                        )}
                </ul>
                <input
                    type="file"
                    ref={fileInputRef}
                    style={{ display: "none" }}
                    accept="image/*,video/*"
                    multiple
                    onChange={addMoreImages}
                />
            </div>
        </div>
    );
}
