import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../../styles/user-feed.css";
import Snackbar from "../snackbar";

export default function CreatePost() {
    const fileInputRef = useRef(null);
    const navigate = useNavigate();
    const [snackbar, setSnackbar] = useState({ open: false });

    const handleCloseSnackbar = () => {
        setSnackbar(prev => ({ ...prev, open: false }));
    };

    const openFileDialog = () => {
        fileInputRef.current.click();
    };

    const handleFileChange = (e) => {
        const files = Array.from(e.target.files);
        if (!files.length) return;

        const images = files.filter(f => f.type.startsWith("image/"));
        const videos = files.filter(f => f.type.startsWith("video/"));

        if (images.length && videos.length) {
            setSnackbar({ open: true, severity: "error", message: "Please select either images or a single video, not both."});
            e.target.value = "";
            return;
        }

        if (videos.length > 1) {
            setSnackbar({ open: true, severity: "error", message: "You can upload only one video."});
            e.target.value = "";
            return;
        }

        navigate("/feed/create/details", {
            state: {
                files: images.length ? images : videos
            }
        });
    };

    return (
        <div className="upload-media">
            <Snackbar
                open={snackbar.open}
                message={snackbar.message}
                severity={snackbar.severity}
                onClose={handleCloseSnackbar}
            />
            <img src="../images/picture.png" alt="preview" /> <br />
            <button className="primary-button" onClick={openFileDialog}>Select from computer</button>
            <input
                type="file"
                ref={fileInputRef}
                style={{ display: "none" }}
                accept="image/*,video/*"
                multiple
                onChange={handleFileChange}
            />
        </div>
    );
};
