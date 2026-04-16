import { TextField } from "@mui/material";
import axios from "axios";
import { useState } from "react";
import { MdSend } from "react-icons/md";
import("../../styles/affiliate.css");

export default function DraftEmail({ email, setEmail, onSuccess, onError }) {
    const [submitDisabled, setSubmitDisabled] = useState(false);

    const sendEmail = () => {
        setSubmitDisabled(true);
        axios.post("/api/affiliate/send-email", { email })
            .then((res) => {
                if (res.data.success) {
                    onSuccess({ open: true, message: res.data.msg, severity: "success", autoHideDuration: 5000 })
                }
            }).catch((err) => {
                onError({ open: true, severity: "error", message: err.response.data.msg })
            }).finally(() => {
                setSubmitDisabled(false);
            })
    }

    const handleChangeEmail = (e) => {
        const { name, value } = e.target;
        setEmail((prev) => ({
            ...prev,
            [name]: value
        }))
    }


    return (
        <div className="draft-email">
            <h2>Draft Email</h2>
            <div className="email-form">
                <TextField
                    fullWidth
                    className="text-field"
                    label="From"
                    value={email.from}
                    slotProps={{
                        input: { readOnly: true },
                        inputLabel: { shrink: true }
                    }}
                />
                <TextField
                    className="text-field"
                    label="To"
                    name="to"
                    onChange={handleChangeEmail}
                    value={email.to}
                    slotProps={{
                        inputLabel: { shrink: true }
                    }}
                />
                <TextField
                    className="text-field"
                    label="Cc"
                    name="cc"
                    onChange={handleChangeEmail}
                    value={email.cc}
                    slotProps={{
                        inputLabel: { shrink: true }
                    }}
                />
                <TextField
                    className="text-field"
                    label="Subject"
                    name="subject"
                    onChange={handleChangeEmail}
                    value={email.subject}
                    slotProps={{
                        inputLabel: { shrink: true }
                    }}
                />
                <TextField
                    className="text-field"
                    multiline
                    rows={8}
                    label="Message"
                    name="message"
                    onChange={handleChangeEmail}
                    value={email.message}
                    slotProps={{
                        inputLabel: { shrink: true }
                    }}
                />
                <button className="primary-button" onClick={sendEmail} disabled={submitDisabled}>
                    Send Email
                    <MdSend />
                </button>
            </div>
        </div>
    )
}