import { useState } from "react";
import Snackbar from "./snackbar";
import { InputAdornment, TextField } from "@mui/material";
import { MdFacebook, MdLink, MdWhatsapp } from "react-icons/md";

export default function ShareProfile({ pathname }) {
    const [snackbar, setSnackbar] = useState({ open: false });
    const link = process.env.REACT_APP_URL + pathname;

    const handleCloseSnackbar = () => {
        setSnackbar(prev => ({ ...prev, open: false }));
    };

    const copy = async () => {
        await navigator.clipboard.writeText(link);
        setSnackbar({ open: true, severity: "info", message: "Link copied!", autoHideDuration: 1500 })
    }

    return (
        <>
            <Snackbar
                open={snackbar.open}
                message={snackbar.message}
                severity={snackbar.severity}
                autoHideDuration={snackbar.autoHideDuration}
                onClose={handleCloseSnackbar}
            />
            <div className="share-container">
                <h4>Share your profile</h4>
                <p>Show your friends where you've been!</p>
                <TextField
                    fullWidth
                    value={link}
                    aria-readonly
                    slotProps={{
                        input: {
                            startAdornment: (
                                <InputAdornment position="start">
                                    <MdLink fontSize={18} className="me-2" />
                                </InputAdornment>
                            ),
                            endAdornment: (
                                <InputAdornment position="end">
                                    <button className="small-button blue" onClick={copy}>
                                        Copy Link
                                    </button>
                                </InputAdornment>
                            ),
                        },
                    }}
                />
                <div className="sm-container">
                    <div className="social-media">
                        <MdFacebook fontSize={35} color="#1877f2" />Facebook
                    </div>
                    <div className="social-media">
                        <MdWhatsapp fontSize={35} color="#1DAA61" />Whatsapp
                    </div>
                </div>

            </div>
        </>

    )
}