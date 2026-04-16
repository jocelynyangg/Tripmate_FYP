import { useEffect, useState } from "react";
import "../../styles/affiliate.css";
import axios from "axios";
import { MdArrowBack } from "react-icons/md";
import { useNavigate } from "react-router-dom";
import CustomDialog from "../../components/custom-dialog";
import AffiliatePayment from "../../components/affiliate/payment";
import Snackbar from "../../components/snackbar";
import dayjs from "dayjs";
import { formatMoney } from "../../common/utils";

export default function AffiliatePayments() {
    const navigate = useNavigate();
    const [allPayments, setAllPayments] = useState([]);
    const [openPayment, setOpenPayment] = useState(false);
    const [amount, setAmount] = useState(0);
    const [snackbar, setSnackbar] = useState({ open: false });
    const user = JSON.parse(sessionStorage.getItem("user"));
    const isAgency = user?.group_id === 2 || user?.role === "agency";

    const handleCloseSnackbar = () => {
        setSnackbar(prev => ({ ...prev, open: false }));
    };


    const loadPayment = async () => {
        axios.get('/api/commission/agency/all')
            .then(async (res) => {
                if (res.data.success) {
                    var data = res.data.data;
                    setAllPayments(data);
                }
            })
    };

    useEffect(() => {
        loadPayment();
    }, []);

    const handleClosePayment = (value) => {
        setSnackbar({ open: true, message: value.msg, severity: "success", autoHideDuration: 5000 })
        setOpenPayment(false);
        loadPayment();
    }

    return (
        <div className="affiliate-page">
            <Snackbar
                open={snackbar.open}
                message={snackbar.message}
                severity={snackbar.severity}
                onClose={handleCloseSnackbar}
                autoHideDuration={snackbar.autoHideDuration}
            />
            <CustomDialog
                maxWidth="sm"
                open={openPayment}
                onClose={() => setOpenPayment(false)}
                closeIcon={true}
            >
                <AffiliatePayment amount={amount} onClose={() => setOpenPayment(false)} onSuccess={handleClosePayment} />
            </CustomDialog>
            <p
                className="back-link"
                onClick={() => {
                    if (isAgency) {
                        navigate('/affiliate/dashboard')
                    } else {
                        navigate('/affiliate/u/dashboard')
                    }
                }}
            >
                <MdArrowBack className="me-2" />
                Back to Dashboard
            </p>
            <div className="page-header d-flex justify-content-between">
                <span>
                    <h3>{isAgency ? "Payment History" : "Earnings History"}</h3>
                    <p>All Past and Pending {isAgency ? "Payment" : "Earnings"}.</p>
                </span>
            </div>

            <div className="affiliate-table-wrapper">
                <table className="affiliate-table">
                    <thead>
                        <tr>
                            <th>#</th>
                            <th>ID</th>
                            <th>Credited Date</th>
                            <th>Booking Value</th>
                            <th>Comm. Rate (%)</th>
                            <th>
                                {isAgency ? "Payment Amount" : "Earnings"}
                            </th>
                            <th>Payment Mode</th>
                            <th>Payment Status</th>
                            <th></th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                        {allPayments.map((p, index) => (
                            <tr key={p.id} className="affiliate-main-row">
                                <td><b>{index + 1}</b></td>
                                <td><i>{p.unique_id}</i></td>
                                <td>{dayjs(p.created_at).format("DD MMMM YYYY")}</td>
                                <td><b>${formatMoney(p.booking_value)}</b></td>
                                <td>{p.commission_rate}%</td>
                                <td><b>${isAgency ? formatMoney(p.amount_total) : formatMoney(p.amount_creator)}</b></td>
                                <td>
                                    {p.status === "paid" && (
                                        "Credit / Debit Card"
                                    )}
                                </td>
                                <td>
                                    <span className={`status-pill ${p.status} mb-1`}>
                                        {p.status}
                                    </span> <br />
                                    {p.status === "paid" ? (
                                        <i className="date">Last Paid: {dayjs(p.paid_at).format("DD MMM YYYY")}</i>
                                    ) : (
                                        <i className="date">{isAgency ? "Due:" : "Receive By:"} {dayjs(p.payment_due).format("DD MMM YYYY")}</i>
                                    )}
                                </td>
                                <td>

                                </td>
                                <td>
                                    {(isAgency && p.status === "unpaid") &&
                                        <button
                                            className="action-button blue"
                                            onClick={() => {
                                                setAmount((prev) => ({
                                                    affiliate_id: p.affiliate_id,
                                                    enquiry_id: p.enquiry_id,
                                                    commission_rate: p.commission_rate,
                                                    commission_created_at: p.created_at,
                                                    booking_value: p.booking_value,
                                                    creator_commission_payable: p.amount_creator,
                                                    tripmate_commission_payable: p.amount_tripmate,
                                                    commission_payable: p.amount_total,
                                                    unpaid_enquiries: p.unpaid_enquiries
                                                }));
                                                setOpenPayment(true);
                                            }}
                                        >
                                            Pay
                                        </button>
                                    }
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

        </div>
    );
}
