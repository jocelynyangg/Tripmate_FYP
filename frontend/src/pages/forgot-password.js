import { useNavigate } from "react-router-dom"
import Snackbar from "../components/snackbar";
import { useState } from "react";
import axios from "axios";

export default function ForgotPassword() {
    const navigate = useNavigate();
    const [email, setEmail] = useState("");
    const [loading, setLoading] = useState(false);
    const [snackbar, setSnackbar] = useState({ open: false });

    const handleCloseSnackbar = () => {
        setSnackbar(prev => ({ ...prev, open: false }));
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        setLoading(true);

        axios.post('/api/auth/sendResetEmail', { email })
            .then((res) => {
                if (res.data.success) {
                    setLoading(false);
                    setSnackbar({ open: true, message: res.data.msg, severity: "success", autoHideDuration: 5000 })
                    setTimeout(() => {
                        navigate("/login");
                    }, 5000);
                } else {
                    setLoading(false);
                    setSnackbar({ open: true, message: res.data.msg, severity: "warning", autoHideDuration: 5000 })
                }
            }).catch((err) => {
                setLoading(false);
                setSnackbar({ open: true, message: err.response.data.msg ?? "Server Error: " + err.message, severity: "warning", autoHideDuration: 5000 })
            })
    }

    return (
        <div className="login">
            <Snackbar
                open={snackbar.open}
                message={snackbar.message}
                severity={snackbar.severity}
                autoHideDuration={snackbar.autoHideDuration ?? 2500}
                onClose={handleCloseSnackbar}
            />
            <div className="login-main">
                <div className="login-container password">
                    <div>
                        <div className="login-header">
                            <img src="/images/logo-icon.png" height={130} width={130} alt="TripMate Logo" />
                            <h5>Forget Password</h5>
                            {/* <p>Please enter your email to receive a reset link via email.</p> */}
                        </div>
                        <div className="input-container">
                            <label className="input-label">Email</label>
                            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                        </div>
                        <div>
                            <button className="primary-button w-full-100 mt-2" onClick={(e) => handleSubmit(e)} disabled={loading}>{loading ? "Loading..." : "Reset Password"}</button>
                            <div className="link">
                                <p>Back to </p><span onClick={() => navigate(`/login`)}>Login</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}