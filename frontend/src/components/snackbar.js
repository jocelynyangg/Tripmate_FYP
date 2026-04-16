import { Alert, Snackbar as MuiSnackbar } from "@mui/material";

export default function Snackbar({ open, message, severity, onClose, autoHideDuration }) {
    return (
        <MuiSnackbar
            open={open}
            autoHideDuration={autoHideDuration}
            onClose={onClose}
            anchorOrigin={{ vertical: "top", horizontal: "center" }}
        >
            <Alert severity={severity} onClose={onClose}>
                {message}
            </Alert>
        </MuiSnackbar>
    )
}