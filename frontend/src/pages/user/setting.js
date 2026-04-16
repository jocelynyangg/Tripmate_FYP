import Snackbar from "../../components/snackbar";
import { getCloudinaryImage } from "../../common/utils";
import { Avatar, Badge, InputAdornment, TextField } from "@mui/material";
import axios from "axios";
import { useEffect, useRef, useState } from "react";
import { MdNavigateBefore } from "react-icons/md";
import { useNavigate } from "react-router-dom";
import Loading from "../../components/loading";

export default function UserSetting() {
    const [loadingPage, setLoadingPage] = useState(true);
    const fileInputRef = useRef();
    const navigate = useNavigate();
    const [profilePhoto, setProfilePhoto] = useState(null);
    const [currentData, setCurrentData] = useState({});
    const [formData, setFormData] = useState({ name: '', username: '', email: '' });
    const [canEdit, setCanEdit] = useState(false);
    const [snackbar, setSnackbar] = useState({ open: false });
    const [selectedImg, setSelectedImg] = useState(null);
    const [message, setMessage] = useState('');
    const [loading, setLoading] = useState(false);

    const handleCloseSnackbar = () => {
        setSnackbar(prev => ({ ...prev, open: false }));
    };

    const handleClickUpload = () => {
        fileInputRef.current.click();
    };

    const handleUpload = async (event) => {
        const image = event.target.files[0];
        if (!image) return;

        setSelectedImg(image);

        const reader = new FileReader();
        reader.onloadend = () => {
            setProfilePhoto(reader.result);
            setFormData((prev) => ({ ...prev, profile_photo: reader.result }))
        };
        reader.readAsDataURL(image);
    };

    const resetForm = async () => {
        await setFormData(currentData);
        const url = await getCloudinaryImage(currentData.profile_photo)
        setProfilePhoto(url);
        setMessage('');
    }

    const fetchUser = () => {
        axios.get("/api/users/current")
            .then(async (res) => {
                if (res.data.success) {
                    const data = res.data.data;

                    if (data.profile_photo !== null) {
                        const url = await getCloudinaryImage(data.profile_photo);
                        setProfilePhoto(url);
                    }

                    setCurrentData(data);
                    setFormData(data);
                    setLoadingPage(false);
                } else {
                    setLoadingPage(false);
                    setMessage("Failed to get user.");
                }
            })
            .catch((err) => {
                if (err.response) {
                    setLoadingPage(false);
                    setMessage(`Failed to get user: ${err.response.data.msg ?? "Server Error: " + err.message}`);
                }
            })
    }

    useEffect(() => {
        fetchUser();
    }, []);

    useEffect(() => {
        if (JSON.stringify(currentData) !== JSON.stringify(formData)) {
            setCanEdit(true);
        } else {
            setCanEdit(false);
        }
    }, [formData, currentData])

    const handleChangeForm = (e) => {
        const { name, value, type } = e.target;
        setFormData({
            ...formData,
            [name]: type === "number" ? Number(value) : value
        });
    };

    // const update = async () => {
    //     setMessage('');
    //     setLoadingPage(false);
    //     setLoading(true);
    //     var newData = formData;
    //     let imagePath;
    //     if (selectedImg !== null) {
    //         const uniqueName = `${formData.email}_${formData.id}`;
    //         imagePath = `profile/${uniqueName}`;
    //         newData = { ...formData, profile_photo: imagePath };
    //     }
    //     axios.post(`/api/users/update/${formData.id}`, { formData: newData })
    //         .then(async (res) => {
    //             if (res.data.success) {
    //                 if ((imagePath ?? '') !== '') {
    //                     const delRef = ref(storage, currentData.profile_photo);
    //                     try {
    //                         await getMetadata(delRef);
    //                         await deleteObject(delRef);
    //                     } catch (err) {
    //                         if (err.code === "storage/object-not-found") {
    //                             console.info("No existing image.");
    //                         } else {
    //                             console.error("Error deleting old image:", err);
    //                         }
    //                     }
    //                     const imageRef = ref(storage, imagePath);
    //                     await uploadBytes(imageRef, selectedImg);
    //                 }

    //                 setSnackbar({ open: true, severity: "success", message: res.data.msg });
    //                 fetchUser();
    //                 setLoading(false);
    //             }
    //         }).catch((err) => {
    //             setLoading(false);
    //             if (err.response) {
    //                 setMessage(err.response.data.msg ?? "Server Error: " + err.message);
    //             }
    //         })
    // }

    const update = async () => {
        setLoading(true);
        setMessage("");

        const fd = new FormData();

        // append image only if changed
        if (selectedImg) {
            fd.append("image", selectedImg);
        }
        fd.append("data", JSON.stringify({ ...formData }));

        axios.post(`/api/users/update/${formData.id}`, fd)
            .then((res) => {
                setSnackbar({ open: true, severity: "success", message: res.data.msg });
                fetchUser();
                setLoading(false);
            })
            .catch((err) => {
                setLoading(false);
                setMessage(err.response?.data?.msg || "Server error");
            });
    };

    if (loadingPage) return <Loading />

    return (
        <div>
            <Snackbar
                open={snackbar.open}
                message={snackbar.message}
                severity={snackbar.severity}
                onClose={handleCloseSnackbar}
            />
            <div className="main setting">
                <p className="navigate-back" onClick={() => navigate(`/u/${formData.username}`)}>
                    <MdNavigateBefore fontSize={25} className="me-2 mb-1" />
                    Back to My Profile
                </p>
                <div className="edit-profile">
                    <h2>Edit Profile</h2>
                    <div>
                        <Badge
                            overlap="circular"
                            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                            badgeContent={
                                <Avatar
                                    src="/images/edit-icon.png"
                                    variant="circular"
                                    sx={{ width: 25, height: 25, cursor: 'pointer' }}
                                    onClick={handleClickUpload}
                                />
                            }
                        >
                            <Avatar
                                src={profilePhoto}
                                variant="circular"
                                sx={{ width: 100, height: 100, cursor: 'pointer' }}
                                onClick={handleClickUpload}
                            />
                        </Badge>
                        <input
                            type="file"
                            accept="image/*"
                            ref={fileInputRef}
                            style={{ display: 'none' }}
                            onChange={handleUpload}
                        />
                    </div>

                    <TextField
                        name="name"
                        variant="outlined"
                        label="Name"
                        placeholder="e.g. John Smith"
                        value={formData.name}
                        slotProps={{ inputLabel: { shrink: true } }}
                        onChange={(e) => handleChangeForm(e)}
                    />
                    <TextField
                        name="username"
                        variant="outlined"
                        label="Username"
                        placeholder="e.g. happytraveler"
                        value={formData.username}
                        onChange={(e) => handleChangeForm(e)}
                        slotProps={{
                            input: {
                                inputLabel: { shrink: true },
                                startAdornment: <InputAdornment position="start">@</InputAdornment>,
                            },
                        }}
                    />
                    <div className="d-grid">
                        <TextField
                            name="email"
                            variant="outlined"
                            label="Email"
                            placeholder="e.g. email@example.com"
                            value={formData.email}
                            slotProps={{ inputLabel: { shrink: true } }}
                            onChange={(e) => handleChangeForm(e)}
                        />
                        {message && <span className="error-message mt-2">{message}</span>}
                    </div>

                    <div>
                        <button className="primary-button me-3" disabled={!canEdit || loading} onClick={update}>{loading ? 'Saving...' : 'Save'}</button>
                        {canEdit &&
                            <span className="reset-link" onClick={resetForm}>
                                Reset
                            </span>
                        }
                    </div>
                </div>
            </div>
        </div>
    )
}