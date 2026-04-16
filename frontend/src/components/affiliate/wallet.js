import { useEffect, useState } from "react";
import "../../styles/affiliate.css";
import axios from "axios";
import { Chip, InputAdornment, TextField } from "@mui/material";
import dayjs from "dayjs";
import { MdAccountBalance, MdAttachMoney } from "react-icons/md";
import { formatMoney } from "../../common/utils";

export default function AffiliateWallet({ amount, withdraw = null, onClose, onSuccess }) {
    const [paymentDetails, setPaymentDetails] = useState({
        amount: '',
        account_number: null
    });
    const [errors, setErrors] = useState({});
    const [trx, setTrx] = useState([]);
    const [showAll, setShowAll] = useState(false);
    const displayedTrx = showAll ? trx : trx.slice(0, 3);

    const createWithdrawal = () => {
        const newErrors = {};
        Object.keys(paymentDetails).forEach((key) => {
            const value = paymentDetails[key];
            if (value === null || value === "" || value === 0) {
                newErrors[key] = "This field is required.";
            } if (key === "amount") {
                if (value > amount) {
                    newErrors[key] = "Withdrawal amount exceeded available balance.";
                } if (value < 1) {
                    newErrors[key] = "Amount must be more than 0.";
                }
            }
        });
        setErrors(newErrors);
        if (Object.keys(newErrors).length > 0) return;

        axios.post(`/api/withdrawal/create`, { paymentDetails })
            .then((res) => {
                if (res.data.success) {
                    getAllTransactions();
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

    const handleClickAcc = () => {
        setPaymentDetails((prev) => ({
            ...prev,
            account_number: withdraw.account_number
        }))
        setErrors((prev) => ({
            ...prev,
            account_number: ''
        }))
    }

    useEffect(() => {
        getAllTransactions();
    }, []);

    const getAllTransactions = () => {
        axios.get("/api/affiliate/creator/transactions")
            .then((res) => {
                if (res.data.success) {
                    const data = res.data.data;
                    setTrx(data);
                }
            })
    }

    return (
        <div className="payment">
            <h4 className="text-start">Withdraw Commission</h4>
            <div className="payment-form mt-4">
                <div className="amt-container">
                    <span className="amt-title">Available Balance</span>
                    <span className="amt-value">${formatMoney(amount)}</span>
                </div>
                <TextField
                    fullWidth
                    required
                    type="number"
                    name="amount"
                    label="Enter Amount"
                    error={!!errors.amount}
                    helperText={errors.amount}
                    onChange={handleChangeInput}
                    slotProps={{
                        inputLabel: { shrink: true },
                        input: {
                            startAdornment: (
                                <InputAdornment position="start">
                                    <MdAttachMoney fontSize={18} />
                                </InputAdornment>
                            ),
                        },
                    }}
                />
                <TextField
                    fullWidth
                    required
                    value={paymentDetails.account_number}
                    name="account_number"
                    label="Account Number"
                    error={!!errors.account_number}
                    helperText={errors.account_number}
                    onChange={handleChangeInput}
                    slotProps={{
                        inputLabel: { shrink: true },
                        input: {
                            startAdornment: (
                                <InputAdornment position="start">
                                    <MdAccountBalance />
                                </InputAdornment>
                            ),
                        },
                    }}
                    inputProps={{
                        maxLength: 16,
                        inputMode: "numeric",
                        pattern: "[0-9]*"
                    }}
                />
                <Chip
                    className="last-account"
                    color="primary"
                    variant="outlined"
                    icon={<MdAccountBalance />}
                    label={withdraw.account_number}
                    onClick={handleClickAcc}
                />
                <i className="info">
                    Bank withdrawl typically take 2-3 business days to process.
                    <br />
                    {withdraw != null &&
                        <span>
                            {/* Last withdrawal: ${Number(withdraw.amount).toFixed(2)} on {dayjs(withdraw.created_at).format("DD MMMM YYYY")} <br/> */}
                            Total Withdrawn: ${Number(withdraw.total).toFixed(2)}
                        </span>
                    }
                </i>
                <div className="buttons">
                    <button
                        className="btn-secondary"
                        onClick={() => {
                            setPaymentDetails({ amount: '', account_number: '' });
                            setErrors({});
                            onClose();
                        }}
                    >
                        Cancel
                    </button>
                    <button className="primary-button" onClick={createWithdrawal}>Confirm</button>
                </div>
                <div className="transactions">
                    <h5>Transactions History</h5>
                    {displayedTrx.map((t) => (
                        <div key={`${t.transaction_type}-${t.id}`} className="transaction d-grid">
                            <span className="date">
                                {dayjs(t.created_at).format("DD MMM YYYY")}
                            </span>
                            <span className="d-flex justify-content-between">
                                <p>
                                    {t.transaction_type === "commission" ? "Commission Earned" : "Withdrawal"}
                                </p>
                                <p className={t.transaction_type}>
                                    {t.transaction_type === "commission" ? "+" : "-"}
                                    ${Number(t.amount).toFixed(2)}
                                </p>
                            </span>
                        </div>
                    ))}

                    {trx.length > 3 && (
                        <p className="view-all mt-2 pe-0" onClick={() => setShowAll(!showAll)}>
                            {showAll ? "Show less" : "Show more..."}
                        </p>
                    )}
                </div>
            </div>

        </div >
    );
}
