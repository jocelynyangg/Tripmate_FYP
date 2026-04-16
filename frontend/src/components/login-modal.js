import axios from "axios";
import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";

export default function LoginModal({ defaultMode, type = false, onSuccess = false }) {
    const navigate = useNavigate();
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(false);
    const [mode, setMode] = useState(defaultMode);
/*
    const login = () => {
        setMessage("");
        setLoading(true);
        axios.post('/api/auth/login', { email, password })
            .then(async (res) => {
                if (res.data.success) {
                    await sessionStorage.setItem("authenticated", true);

                    if (type && type !== "trip") {
                        await sessionStorage.removeItem("profileLink");
                        onSuccess(type);
                    } else if (type === "trip") {
                        await sessionStorage.removeItem("profileLink");
                        onSuccess(type);
                    } else {
                        await navigate('/home');
                    }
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

    const login = () => {
        setMessage("");
        setLoading(true);

        axios.post('/api/auth/login', { email, password })
            .then((res) => {
                if (res.data.success) {
                    const user = res.data.data;

                    sessionStorage.setItem("authenticated", true);
                    sessionStorage.setItem("user", JSON.stringify(user));

                    // Agency always goes to dashboard
                    if (user.group_id === 2) {
                        navigate("/agency/dashboard");
                        return;
                    }

                    if (type && type !== "trip") {
                        sessionStorage.removeItem("profileLink");
                        onSuccess(type);
                    } else if (type === "trip") {
                        sessionStorage.removeItem("profileLink");
                        onSuccess(type);
                    } else {
                        navigate("/home");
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
                    await sessionStorage.setItem("authenticated", true);

                    if (type && type !== "trip") {
                        await navigate(type);
                        await sessionStorage.removeItem("profileLink");
                    } else if (type === "trip") {
                        onSuccess(type);
                    } else {
                        await navigate('/home');
                    }

                    setLoading(false);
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
        setLoading(false);
        setName("");
        setEmail("");
        setPassword("");
        setMessage("");
    }, [mode])

    return (
        <div className="login-container" style={{ width: "unset", minHeight: "unset" }}>
            <div>
                <div className="login-header">
                    <h4>{mode === "login" ? `Please login first.` : `Please signup first.`}</h4>
                </div>
                {mode === "signup" &&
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
                        <div className="link float-end">
                            <span onClick={() => navigate(`/forgot-password`)}>Forgot password?</span>
                        </div>
                        <button className="primary-button w-full-100 mt-2" onClick={() => login()} disabled={loading}>{loading ? "Logging in..." : "Login"}</button>
                        <div className="link justify-content-center">
                            <p>Don't have an account?</p><span onClick={() => setMode("signup")}>Sign up</span>
                        </div>
                    </div>
                ) : (
                    <div>
                        <button className="primary-button w-full-100 mt-2" onClick={() => signup()} disabled={loading}>{loading ? "Registering..." : "Register"}</button>
                        <div className="link justify-content-center">
                            <p>Already has an account?</p><span onClick={() => setMode("login")}>Log in</span>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}