import axios from "axios"
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

export default function Verification() {
    const navigate = useNavigate();
    const [status, setStatus] = useState(null);
    const { token } = useParams();

    useEffect(() => {
        if (!token) return;

        const verifyEmail = async () => {
            try {
                const res = await axios.get(`/api/auth/verify/${token}`);

                if (res.data.success) {
                    const msg = res.data.msg || "";
                    if (res.data.type?.toLowerCase() === "activated") {
                        navigate(`/verification-status/1/${msg}`);
                    } else {
                        navigate(`/verification-status`);
                    }
                } else {
                    const msg = res.data.msg || "Verification failed.";
                    navigate(`/verification-status/0/${msg}`);
                }
            } catch (err) {
                const msg = err.response?.data?.msg || "Something went wrong during verification.";
                console.error("Verification error:", msg);
                navigate(`/verification-status/0/${msg}`);
            } finally {
                setStatus(true);
            }
        };

        verifyEmail();
    }, [token]);

    useEffect(() => { }, [status]);
    return <div className="mt-5">Verifying your email...</div>;
}