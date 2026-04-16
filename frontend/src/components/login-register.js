import axios from "axios";
import { useNavigate, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { MdLogin, MdPersonAddAlt } from "react-icons/md";
import Snackbar from "./snackbar";


export default function LoginRegister({ defaultMode }) {
    const navigate = useNavigate();
    const location = useLocation();
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(false);
    const [mode, setMode] = useState(defaultMode);
    const [snackbar, setSnackbar] = useState({ open: false });

    const handleCloseSnackbar = () => {
        setSnackbar((prev) => ({ ...prev, open: false }));
    };
    /*
        const login = () => {
            setMessage("");
            setLoading(true);
            axios.post('/api/auth/login', { email, password })
                .then(async (res) => {
                    if (res.data.success) {
                        await navigate('/home');
                        await sessionStorage.setItem("authenticated", true);
                        setLoading(false);
                    }
                })
                .catch((err) => {
                    if (err.response) {
                        setLoading(false);
                        setMessage(err.response.data.msg ?? "Server Error: " + err.message);
                    }
                })
        }
    */
    //changes made here for travel agency
    const login = () => {
        setMessage("");
        setLoading(true);

        const redirectParam = new URLSearchParams(location.search).get("redirect");

        const safeRedirect = redirectParam && redirectParam.startsWith("/") ? redirectParam : null;

        axios.post('/api/auth/login', { email, password })
            .then((res) => {
                if (res.data.success) {
                    const user = res.data.data;

                    sessionStorage.setItem("authenticated", true);
                    sessionStorage.setItem("user", JSON.stringify(user));

                    if (user.group_id === 2) {
                        navigate("/agency/dashboard", { replace: true });
                    } else if (user.group_id === 4) {
                        navigate("/admin", { replace: true });
                    } else if (safeRedirect) {
                        navigate(safeRedirect, { replace: true });
                    } else {
                        navigate("/home", { replace: true });
                    }

                    setLoading(false);
                }
            })
            .catch((err) => {
                if (err.response) {
                    setLoading(false);
                    setMessage(err.response.data.msg ?? "Server Error: " + err.message);
                }
            });
    };

    const signup = () => {
        setMessage("");
        setLoading(true);
        axios.post('/api/auth/register', { name, email, password })
            .then(async (res) => {
                if (res.data.success) {
                    sessionStorage.setItem(
                        "login_snackbar",
                        JSON.stringify({
                            message: "Please verify your email first before login.",
                            severity: "success"
                        })
                    );

                    setLoading(false);
                    navigate('/login');
                }
            })
            .catch((err) => {
                if (err.response) {
                    setMessage(err.response.data.msg ?? "Server Error: " + err.message);
                    setLoading(false);
                }
            })
    }

    useEffect(() => {
        const data = sessionStorage.getItem("login_snackbar");

        if (data) {
            const snackbar = JSON.parse(data);
            setSnackbar({
                open: true,
                message: snackbar.message,
                severity: snackbar.severity,
                autoHideDuration: 10000
            });

            sessionStorage.removeItem("login_snackbar");
        }
    }, []);

    useEffect(() => {
        setLoading(false);
        setName("");
        setEmail("");
        setPassword("");
        setMessage("");
    }, [mode])

    return (
        <div className="login-main">
            <Snackbar
                open={snackbar.open}
                message={snackbar.message}
                severity={snackbar.severity}
                onClose={handleCloseSnackbar}
                autoHideDuration={snackbar.autoHideDuration}
            />
            <div className="login-container">
                <div>
                    <div className="login-header">
                        <img className="login-logo" src="/images/logo-icon.png" alt="TripMate Logo" />
                        <h5>{mode === "login" ? "Welcome back to Tripmate!" : "Create your TripMate Account"}</h5>
                    </div>
                    {mode === "register" &&
                        <div className="input-container">
                            <label className="input-label">Name</label>
                            <input type="text" value={name} onChange={(e) => setName(e.target.value)} required />
                        </div>
                    }
                    <div className="input-container">
                        <label className="input-label">Email</label>
                        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                    </div>
                    <div className="input-container">
                        <label className="input-label">Password</label>
                        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                        {message && <p className="error-message">{message}</p>}
                    </div>
                    {mode === "login" ? (
                        <div>
                            <button className="primary-button w-full-100 mt-2" onClick={(e) => login(e)} disabled={loading}>{loading ? "Logging in..." : "Login"}</button>
                            <div className="link">
                                <span onClick={() => navigate(`/forgot-password`)}>Forgot password?</span>
                            </div>
                            {/* <div className="link">
                            <p>Don't have an account?</p><span onClick={() => setMode("signup")}>Sign up</span>
                        </div> */}
                        </div>
                    ) : (
                        <div>
                            <button className="primary-button w-full-100 mt-2" onClick={(e) => signup(e)} disabled={loading}>{loading ? "Registering..." : "Register"}</button>
                            <div className="link">
                                <p>Already has an account?</p><span onClick={() => setMode("login")}>Log in</span>
                            </div>
                        </div>
                    )}
                </div>
                <div className="login-tab">
                    <div className={`tab ${mode === "login" ? "active" : ""}`} onClick={() => setMode("login")}>Login <MdLogin fontSize={20} /></div>
                    <div className={`tab ${mode === "register" ? "active" : ""}`} onClick={() => setMode("register")}>Sign Up <MdPersonAddAlt fontSize={20} /></div>
                </div>
            </div>
        </div>
    )
}