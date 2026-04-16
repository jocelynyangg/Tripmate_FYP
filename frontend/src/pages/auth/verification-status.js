import { useEffect } from "react";
import { MdCheckCircleOutline, MdErrorOutline } from "react-icons/md";
import { useNavigate, useParams } from "react-router-dom";

export default function VerificationStatus() {
    const { status, msg } = useParams();

    useEffect(() => {
        console.log(status);
    }, [status]);

    return (
        <div className="template-main">
            <div className="nav-container">
                <div className="logo-container">
                    <img src="/images/logo-icon.png" className="logo-icon" alt="logo" />
                    <p className="logo-name">tripmate</p>
                </div>
            </div>
            <div className="main">
                <div className="content">
                    {Number(status) !== 0 ?
                        <div>
                            <MdCheckCircleOutline color="green" fontSize={100} />
                            <div>
                                {msg?.toLowerCase().includes("activated") ? <h3>Account Activated.</h3> : <h3>Email Verified!</h3>}
                                <p className="text-center">
                                    {msg ?? "Thank you for verifying your email, you may continue to use your Tripmate account."}
                                </p>
                            </div>
                        </div>
                        :
                        <div>
                            <MdErrorOutline color="red" fontSize={100} />
                            <h3>Verification failed.</h3>
                            {msg.toLowerCase().includes("expired") ? (
                                <p className="text-center">
                                    The link you are attempting to access has expired.
                                    Please contact our administrator for assistance.
                                </p>
                            ) : (
                                <p className="text-center">
                                    Error: {msg}. Please contact our administrator for assistance.
                                </p>
                            )}
                        </div>}
                    <div className="mt-5 small">
                        &copy; {new Date().getFullYear()} Tripmate. All rights reserved.
                    </div>
                </div>
            </div>

        </div>
    )
}