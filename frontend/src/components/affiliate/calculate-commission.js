import { InputAdornment, TextField } from "@mui/material";
import "../../styles/affiliate.css";
import { useEffect, useState } from "react";
import CustomDialog from "../custom-dialog";
import axios from "axios";
import dayjs from "dayjs";
import { formatMoney } from "../../common/utils";

export default function CalculateCommission({ details, setDetails, onSuccess }) {
    const [commission, setCommission] = useState({ affiliate_id: details.id, partner_id: details.partner_id, enquiry_id: details.enquiry_id });
    const [openAckownledge, setOpenAckownledge] = useState(false);
    const [commissionDetails, setCommissionDetails] = useState({});
    const [errors, setErrors] = useState({});

    useEffect(() => {
        if (Number(details.value) > 0) {
            calculateFee(details.value);
        }
    }, [])

    const handleChangeDetails = (e) => {
        const { name, value } = e.target;
        setDetails((prev) => ({
            ...prev,
            [name]: value
        }))

        setErrors((prev) => ({
            ...prev,
            [name]: ''
        }))

        calculateFee(value);
    }

    const calculateFee = (value) => {
        const total_commission = value * (details.commission_rate / 100);
        const creator_earn = total_commission * 0.7;
        const tripmate_earn = total_commission * 0.3;

        setCommission((prev) => ({
            ...prev,
            booking_value: Number(value).toFixed(2) || (0).toFixed(2),
            amount_total: total_commission,
            amount_creator: Number(creator_earn).toFixed(2) || (0).toFixed(2),
            amount_tripmate: Number(tripmate_earn).toFixed(2) || (0).toFixed(2)
        }))
    }

    const createCommission = () => {
        const newErrors = {};
        Object.keys(details).forEach((key) => {
            const value = details[key];
            if (key === "value") {
                if (value === null || value === "" || value === 0) {
                    newErrors[key] = "This field is required.";
                } if (value < 0) {
                    newErrors[key] = "Booking value must be more than 0.";
                }
            }
        });
        setErrors(newErrors);
        if (Object.keys(newErrors).length > 0) return;

        axios.post("/api/commission/create", { commission })
            .then((res) => {
                if (res.data.success) {
                    setCommissionDetails(res.data.data);
                    setOpenAckownledge(true);
                }
            })
    }

    return (
        <div className="calculate-com">
            <CustomDialog
                maxWidth="sm"
                open={openAckownledge}
            >
                <div className="acknowledgement">
                    <div className="text-center">
                        <img className="success mb-4" src="../../images/success.gif" alt="success" width={120} height={120} />
                    </div>
                    <h3>Commission Credited</h3>

                    <table className="detail-table">
                        <tr>
                            <th colSpan={2}>Commission Details</th>
                        </tr>
                        <tr>
                            <td>Date</td>
                            <td>{dayjs(commissionDetails?.current_date).format("DD MMMM YYYY")}</td>
                        </tr>
                        <tr>
                            <td>Referral ID</td>
                            <td>{details?.unique_id}</td>
                        </tr>
                        <tr>
                            <td>Creator Name</td>
                            <td>{commissionDetails?.name} <i>(@{commissionDetails?.username})</i></td>
                        </tr>

                        <tr>
                            <td>Creator Commission (70%)</td>
                            <td>${formatMoney(commission?.amount_creator)}</td>
                        </tr>
                        <tr>
                            <td>Tripmate Commission (30%)</td>
                            <td>${formatMoney(commission?.amount_tripmate)}</td>
                        </tr>
                        <tr>
                            <td>Total Payable</td>
                            <td className="amount">${formatMoney(commission?.amount_total)}</td>
                        </tr>
                    </table>
                    <div className="note">
                        <p>Please make payment in <a className="link" href={`${process.env.REACT_APP_URL}/affiliate/dashboard`} target="_blank">
                            Affiliate Dashboard
                        </a> by <b>{dayjs(commissionDetails?.one_month_later).format("DD MMM YYYY")}</b>, otherwise a penalty fee will be charged.</p>
                    </div>
                    <div className="text-center">
                        <button className="action-button blue" onClick={onSuccess}>Confirm</button>
                    </div>
                </div>
            </CustomDialog>
            <h2>Looks like this trip has been booked! 👀</h2>
            <p>This package was referred from Content Creator <b>{details?.creator_name}</b></p>
            <p>Referral ID: {details?.unique_id}</p>
            <div className="calc-form">
                <TextField
                    label="Booking Value"
                    type="number"
                    value={details?.value}
                    error={!!errors.value}
                    helperText={errors.value}
                    name="value"
                    required
                    placeholder="0.00"
                    className="text-field"
                    onChange={handleChangeDetails}
                    slotProps={{
                        input: {
                            startAdornment: <InputAdornment position="start">$</InputAdornment>,
                        },
                    }}
                />
                <TextField
                    label="Commission Rate"
                    value={details?.commission_rate}
                    name="commission_rate"
                    type="number"
                    placeholder="0"
                    className="text-field"
                    slotProps={{
                        input: {
                            readOnly: true,
                            endAdornment: <InputAdornment position="start">%</InputAdornment>
                        },
                        inputLabel: { shrink: true }
                    }}
                />

                <TextField
                    label="Creator Earns (70%)"
                    value={isNaN(commission?.amount_creator) ? 0 : commission?.amount_creator}
                    placeholder="0.00"
                    className="text-field"
                    slotProps={{
                        input: {
                            startAdornment: <InputAdornment position="start">$</InputAdornment>,
                            readOnly: true
                        },
                    }}
                />
                <TextField
                    label="Tripmate Earns (30%)"
                    value={isNaN(commission?.amount_tripmate) ? 0 : commission?.amount_tripmate}
                    placeholder="0.00"
                    className="text-field"
                    slotProps={{
                        input: {
                            startAdornment: <InputAdornment position="start">$</InputAdornment>,
                            readOnly: true
                        },
                    }}
                />
                <button className="primary-button" onClick={createCommission}>Confirm</button>
            </div>
        </div>
    );
};