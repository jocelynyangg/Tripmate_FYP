import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../../styles/affiliate.css";
import axios from "axios";
import CustomDialog from "../../components/custom-dialog";
import AffiliateEnquiriesBookings from "./affiliate-bookings";
import dayjs from "dayjs";
import { Avatar, Tooltip } from "@mui/material";
import { formatMoney, getCloudinaryImageList } from "../../common/utils";
import { MdCopyAll, MdOutlineWallet } from "react-icons/md";
import AffiliateWallet from "../../components/affiliate/wallet";

// const STATUSES = ["total", "clicks", "bookings", "paid", "payable"];
const STATUSES = ["total", "bookings", "earnings", "pending"];

export default function UserAffiliateDashboard() {
    const user = JSON.parse(sessionStorage.getItem("user"));
    const isAgency = user?.group_id === 2 || user?.role === "agency";
    const navigate = useNavigate();
    const [recentAffiliates, setRecentAffiliates] = useState([]);
    const [recentAffiliateBookings, setRecentAffiliateBookings] = useState([]);
    const [stats, setStats] = useState({
        total: { description: "Total Affiliate Links", count: 0 },
        bookings: { description: "Bookings via Affiliate", count: 0 },
        earnings: { description: "Earnings", count: 0 },
        pending: { description: "Pending Commission", count: 0 },
    });
    const [openPayment, setOpenPayment] = useState(false);
    const [amount, setAmount] = useState(0);
    const [openEnquiries, setOpenEnquiries] = useState(false);
    const [selectedAffiliateId, setSelectedAffiliateId] = useState(null);
    const [copiedLink, setCopiedLink] = useState(null);
    const [lastWithdrawal, setLastWithdrawal] = useState(null);

    function formateDate(date) {
        return dayjs(date).format("DD MMM YYYY");
    }

    const loadStats = async () => {
        axios.get('/api/affiliate/metrics')
            .then(async (res) => {
                if (res.data.success) {
                    const data = res.data.data;
                    const lastPaid = formateDate(data?.last_paid_date);
                    const paymentDue = formateDate(data?.latest_unpaid_due_date);
                    const lastPaidDesc = data.last_paid_date ? "Last Paid " + lastPaid : "Earnings";
                    const paymentDueDesc = data.latest_unpaid_due_date ? "Receive By " + paymentDue : "Pending Payment";
                    setStats((prev) => ({
                        total: { ...prev.total, count: data?.affiliate_count || 0 },
                        // clicks: { ...prev.clicks, count: data?.total_clicks || 0 },
                        bookings: { ...prev.bookings, count: data?.bookings_count || 0 },
                        earnings: { ...prev.paid, description: "Earnings", subDesc: lastPaidDesc, count: "$" + formatMoney(data?.creator_paid_commission) },
                        pending: { ...prev.payable, description: "Pending Commission", subDesc: paymentDueDesc, count: "$" + formatMoney(data?.creator_commission_payable) }
                    }));
                }
            })
    };

    const loadAffiliate = async () => {
        axios.get('/api/affiliate/recent')
            .then(async (res) => {
                if (res.data.success) {
                    var data = res.data.data;
                    data = await getCloudinaryImageList(data);
                    setRecentAffiliates(data);
                }
            })
    };

    const loadAffiliateBookings = async () => {
        axios.get('/api/affiliate/top-packages')
            .then((res) => {
                if (res.data.success) {
                    const data = res.data.data;
                    setRecentAffiliateBookings(data);
                }
            })
    };

    useEffect(() => {
        loadStats();
        getCreatorCom();
    }, []);

    useEffect(() => {
        loadAffiliate();
        loadAffiliateBookings();
    }, []);

    const viewAllLinks = () => {
        navigate('/affiliate/links')
    }

    const handleClosePayment = () => {
        setOpenPayment(false);
        getCreatorCom();
    }

    const copy = async (value) => {
        const link = `${process.env.REACT_APP_URL}/${value}`;
        await navigator.clipboard.writeText(link);
        setCopiedLink(value);
    }

    const getCreatorCom = () => {
        axios.get("/api/commission/creator/all")
            .then((res) => {
                if (res.data.success) {
                    const earnings = res.data.earnings;
                    const withdrawn_amt = Number(res.data.withdrawn_amt);
                    const last_withdrawal = res.data.last_withdrawal;
                    setAmount(earnings - withdrawn_amt);
                    setLastWithdrawal({ ...last_withdrawal, total: withdrawn_amt });
                }
            })
    }

    if (!user) return;

    return (
        <div className="affiliate-page">
            <CustomDialog
                maxWidth="sm"
                open={openPayment}
                onClose={() => setOpenPayment(false)}
                closeIcon={true}
            >
                <AffiliateWallet amount={amount} withdraw={lastWithdrawal} onClose={() => setOpenPayment(false)} onSuccess={handleClosePayment} />
            </CustomDialog>

            <CustomDialog
                maxWidth="lg"
                open={openEnquiries}
                onClose={() => setOpenEnquiries(false)}
                closeIcon={true}
            >
                <AffiliateEnquiriesBookings affiliateId={selectedAffiliateId} />
            </CustomDialog>
            <div className="page-header">
                <h3>Affiliate Dashboard</h3>
                <p>Affiliate link statistics.</p>
            </div>

            <div className="stats-container">
                <div className="affiliate-stats">
                    {STATUSES.map(s => (
                        <div key={s} className={`affiliate-stat ${s}`}>
                            <h2>
                                {stats[s].count || 0}
                            </h2>
                            <p>
                                {stats[s].description} <br />
                                {stats[s].subDesc && (
                                    <span className="date">({stats[s].subDesc})</span>
                                )}
                            </p>
                        </div>
                    ))}
                </div>
                <button className="action-button black" onClick={() => setOpenPayment(true)}>
                    <MdOutlineWallet fontSize={20} />
                    ${(formatMoney(amount)) || (0).toFixed(2)}
                </button>
            </div>

            <div className="primary-actions">
                <p className="affiliate-section-header">✨ PRIMARY ACTIONS</p>
                <div className="buttons">
                    {isAgency &&
                        <button className="btn-secondary" onClick={() => navigate("/affiliate/generate")}>Generate Link</button>
                    }
                    <button className="btn-secondary" onClick={viewAllLinks}>View All Affiliate Links</button>
                    <button className="btn-secondary" onClick={() => navigate("/affiliate/payments-history")}>Earnings & Payment Histories</button>

                </div>
            </div>

            <div className="affiliate-table-wrapper">
                <p className="affiliate-section-header">🔥 Top Booked Affiliate Link</p>
                <table className="affiliate-table">
                    <thead>
                        <tr>
                            <th>#</th>
                            <th>Package</th>
                            <th>Bookings</th>
                            <th>Total Booking Value</th>
                            <th>Your Comm.</th>
                        </tr>
                    </thead>
                    <tbody>
                        {recentAffiliateBookings.map((affiliate, index) => (
                            <tr key={affiliate.id} className="affiliate-main-row">
                                <td><b>{index + 1}</b></td>
                                <td className="d-flex">
                                    <img className="package-image me-3" style={{ marginLeft: "0px" }} alt={affiliate.name} src={affiliate.cover_url} />
                                    <span>
                                        <b>{affiliate.name}</b>
                                        <p>{affiliate.style}</p>
                                        <p>{affiliate.destination} ({affiliate.days} days {affiliate.package_nights} nights)</p>
                                        <p>{affiliate.price > 0  ? `$${formatMoney(affiliate.price)}`: affiliate.pricing_note}</p>
                                    </span>
                                </td>
                                <td>
                                    <b>{affiliate.bookings}</b>
                                </td>
                                <td>
                                    <b>${formatMoney(affiliate.total_booking_value)}</b>
                                </td>
                                <td>
                                    {affiliate.creator_commission_earned > 0 &&
                                        <>
                                            <b>${formatMoney(affiliate.creator_commission_earned)}</b>
                                            <span className="status-pill paid ms-2 mb-2">Paid</span>
                                            <br />
                                        </>
                                    }
                                    {affiliate.creator_commission_payable > 0 &&
                                        <>
                                            <b>${formatMoney(affiliate.creator_commission_payable)}</b>
                                            <span className="status-pill partial ms-2 mb-2">Pending</span>
                                        </>
                                    }
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>


            <div>
                <div className="affiliate-table-wrapper">
                    <span className="d-flex justify-content-between align-items-end">
                        <p className="affiliate-section-header">✅ Recent Affiliate Booking Links</p>
                        <p className="view-all" onClick={viewAllLinks}>View all &gt;&gt;</p>
                    </span>
                    <table className="affiliate-table">
                        <thead>
                            <tr>
                                <th>#</th>
                                <th>Travel Agency</th>
                                <th>Package</th>
                                <th>Bookings</th>
                                <th>Comm. Rate</th>
                                <th>Your Comm.</th>
                                {/* <th>Payment Status</th> */}
                                <th></th>
                            </tr>
                        </thead>
                        <tbody>
                            {recentAffiliates.map((affiliate, index) => (
                                <tr key={affiliate.id} className="affiliate-main-row">
                                    <td><b>{index + 1}</b></td>
                                    <td>
                                        <span className="d-flex">
                                            <Avatar className="avatar" src={affiliate.agency_profile_photo} />
                                            <span>
                                                <i>{affiliate.unique_id}</i>
                                                {(copiedLink && copiedLink === affiliate.unique_id) ? (
                                                    <span className="copied-link">Link copied!</span>
                                                ) : (
                                                    <Tooltip title="Copy affiliate link." placement="top">
                                                        <MdCopyAll className="copy" onClick={() => copy(affiliate.unique_id)} />
                                                    </Tooltip>
                                                )
                                                }
                                                <br />
                                                <b>{affiliate.agency_name}</b> (<i>@{affiliate.agency_username}</i>) <br />
                                                <p>{affiliate.agency_email}</p>
                                                {/* <p>
                                                    Comm. Earned
                                                    <span className="earnings">${affiliate.creator_commission_earned}</span>
                                                </p> */}
                                            </span>
                                        </span>
                                    </td>
                                    <td>
                                        <span>
                                            <img className="package-image" alt={affiliate.package_name} src={affiliate.package_cover_url} /> <br />
                                            <b>{affiliate.package_name}</b>
                                            <p>{affiliate.package_style}</p>
                                            <p>{affiliate.package_destination} ({affiliate.package_days} days {affiliate.package_nights} nights)</p>
                                            <p>{affiliate.package_price > 0  ? `$${formatMoney(affiliate.package_price)}`: affiliate.pricing_note}</p>
                                        </span>
                                    </td>
                                    <td>
                                        <b>{affiliate.bookings} {affiliate.bookings > 1 ? "bookings" : "booking"}</b> <br />
                                        <b>{affiliate.total_booking_value > 0 && <span>@ ${formatMoney(affiliate.total_booking_value)}</span>}</b>
                                    </td>
                                    <td>
                                        <p>{affiliate.commission_rate}%</p>
                                    </td>
                                    <td>
                                        {affiliate.creator_commission_earned > 0 &&
                                            <>
                                                <b>${formatMoney(affiliate.creator_commission_earned)}</b>
                                                <span className="status-pill paid ms-2 mb-2">Paid</span>
                                                <br />
                                            </>
                                        }
                                        {affiliate.creator_commission_payable > 0 &&
                                            <>
                                                <b>${formatMoney(affiliate.creator_commission_payable)}</b>
                                                <span className="status-pill partial ms-2 mb-2">Pending</span>
                                            </>
                                        }
                                    </td>
                                    {/* <td>
                                        <b>${(Number(affiliate.total_creator_earned)).toFixed(2) || (0).toFixed(2)}</b>
                                    </td> */}
                                    {/* <td>
                                        {(affiliate.creator_commission_earned > 0 || affiliate.commission_payable > 0) && (() => {
                                            let status = "";

                                            if (affiliate.creator_commission_earned > 0 && Number(affiliate.creator_commission_payable) === 0) {
                                                status = "paid";
                                            } else if (Number(affiliate.creator_commission_earned) === 0 && affiliate.creator_commission_payable > 0) {
                                                status = "unpaid";
                                            } else if (Number(affiliate.creator_commission_earned) > 0 && Number(affiliate.creator_commission_payable) > 0) {
                                                status = "partial";
                                            }

                                            return (
                                                <span className={`status-pill ${status}`}>
                                                    {status}
                                                </span>
                                            );
                                        })()}
                                    </td> */}
                                    <td>
                                        {affiliate.bookings > 0 &&
                                            <button
                                                className="action-button me-2"
                                                onClick={() => {
                                                    setSelectedAffiliateId(Number(affiliate.affiliate_id));
                                                    setOpenEnquiries(true);
                                                }}
                                            >
                                                View
                                            </button>
                                        }
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

        </div>
    );
}
