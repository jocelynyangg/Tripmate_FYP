import { useState } from "react";
import "../../styles/affiliate.css";
import axios from "axios";
import { TextField } from "@mui/material";
import dayjs from "dayjs";
import { formatMoney } from "../../common/utils";

export default function AffiliatePayment({ amount, onClose, onSuccess }) {
    const [paymentDetails, setPaymentDetails] = useState({
        name: '',
        card_number: null,
        cvv: null,
        expiry_date: null
    });
    const [errors, setErrors] = useState({});

    const createPayment = () => {
        const newErrors = {};
        Object.keys(paymentDetails).forEach((key) => {
            const value = paymentDetails[key];
            if (value === null || value === "" || value === 0) {
                newErrors[key] = "This field is required.";
            } if (key === "expiry_date") {
                const expiry = dayjs(value, "MM/YY", true);

                if (!expiry.isValid() || expiry.endOf("month").isBefore(dayjs())) {
                    newErrors[key] = "Invalid or expired date.";
                }
            }
        });
        setErrors(newErrors);
        if (Object.keys(newErrors).length > 0) return;

        if (paymentDetails.card_number.length < 16) {
            newErrors.card_number = "Invalid card number";
        }
        if (paymentDetails.cvv.length < 3) {
            newErrors.cvv = "Invalid CVV";
        }
        if (!/^\d{2}\/\d{2}$/.test(paymentDetails.expiry_date)) {
            newErrors.expiry_date = "Use MM/YY format";
        }

        setErrors(newErrors);
        if (Object.keys(newErrors).length > 0) return;

        const affiliate_id = amount.affiliate_id;
        const enquiry_ids = amount.unpaid_enquiries;
        axios.post(`/api/commission/update/${affiliate_id}`, {enquiry_ids})
            .then((res) => {
                if (res.data.success) {
                    onSuccess({ msg: res.data.msg });
                }
            })
    }

    const handleChangeInput = (e) => {
        const { name, value } = e.target;

        setPaymentDetails((prev) => ({
            ...prev,
            [name]: value
        }))

        setErrors((prev) => ({
            ...prev,
            [name]: ''
        }))
    }

    return (
        <div className="payment">
            <h4 className="text-start">Complete Payment</h4>
            <div className="payment-form">
                <TextField
                    fullWidth
                    required
                    name="name"
                    label="Card Name"
                    placeholder="John Doe"
                    error={!!errors.name}
                    helperText={errors.name}
                    onChange={handleChangeInput}
                    slotProps={{ inputLabel: { shrink: true } }}
                />
                <TextField
                    fullWidth
                    required
                    name="card_number"
                    label="Card Number"
                    placeholder="1234 5678 9012 3456"
                    error={!!errors.card_number}
                    helperText={errors.card_number}
                    onChange={(e) =>
                        setPaymentDetails(prev => ({
                            ...prev,
                            card_number: e.target.value.replace(/\D/g, '').slice(0, 16)
                        }))
                    }
                    slotProps={{ inputLabel: { shrink: true } }}
                    inputProps={{
                        maxLength: 16,
                        inputMode: "numeric",
                        pattern: "[0-9]*"
                    }}
                />
                <div className="d-flex column-gap-2">
                    <TextField
                        fullWidth
                        required
                        name="cvv"
                        label="CVV"
                        type="password"
                        error={!!errors.cvv}
                        helperText={errors.cvv}
                        onChange={handleChangeInput}
                        slotProps={{ inputLabel: { shrink: true } }}
                        inputProps={{ maxLength: 3 }}
                    />
                    <TextField
                        fullWidth
                        required
                        name="expiry_date"
                        label="Expiry Date"
                        placeholder="MM/YY"
                        error={!!errors.expiry_date}
                        helperText={errors.expiry_date}
                        onChange={handleChangeInput}
                        slotProps={{ inputLabel: { shrink: true } }}
                        inputProps={{ maxLength: 5 }}
                    />
                </div>
                <hr />
                <div className="payment-details">
                    <table className="first-table">
                        <tbody>
                            <tr>
                                <td>
                                    <b>Booking Value</b>
                                    <p>Commission Rate {Number(amount?.commission_rate).toFixed(3) || (0).toFixed(2)}%</p>
                                    <p>Amount was credited on {dayjs(amount?.commission_created_at).format("MMMM DD, YYYY")}</p>
                                </td>
                                <td>${formatMoney(amount?.booking_value) || (0).toFixed(2)}</td>
                            </tr>
                        </tbody>
                    </table>
                    <hr />
                    <table className="second-table">
                        <tbody>
                            <tr>
                                <td className="total">Creator (70%)</td>
                                <td>${formatMoney(amount?.creator_commission_payable) || (0).toFixed(2)}</td>
                            </tr>
                            <tr>
                                <td className="total">Tripmate (30%)</td>
                                <td>${formatMoney(amount?.tripmate_commission_payable) || (0).toFixed(2)}</td>
                            </tr>
                            <tr>
                                <td className="total">Total:</td>
                                <td>
                                    {amount && (
                                        <span className="amount">${formatMoney(amount?.commission_payable) || (0).toFixed(2)}</span>
                                    )}
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
                <div className="buttons">
                    <button
                        className="btn-secondary"
                        onClick={() => {
                            setPaymentDetails({
                                name: '',
                                card_number: '',
                                cvv: '',
                                expiry_date: ''
                            });
                            setErrors({});
                            onClose();
                        }}
                    >
                        Cancel
                    </button>
                    <button className="primary-button" onClick={createPayment}>Continue</button>
                </div>
            </div>
        </div>
    );
}
