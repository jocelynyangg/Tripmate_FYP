import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../../styles/affiliate.css";
import axios from "axios";
import CustomDialog from "../../components/custom-dialog";
import AffiliatePayment from "../../components/affiliate/payment";
import AffiliateEnquiriesBookings from "./affiliate-bookings";
import dayjs from "dayjs";
import { Avatar, Tooltip } from "@mui/material";
import { formatMoney, getCloudinaryImageList } from "../../common/utils";
import { MdCopyAll } from "react-icons/md";

// const STATUSES = ["total", "clicks", "bookings", "paid", "payable"];
const STATUSES = ["total", "bookings", "paid", "payable"];

export default function AffiliateDashboard() {
    const navigate = useNavigate();
    const [recentAffiliates, setRecentAffiliates] = useState([]);
    const [recentAffiliateBookings, setRecentAffiliateBookings] = useState([]);
    const [stats, setStats] = useState({
        total: { description: "Total Affiliate Links", count: 0 },
        // clicks: { description: "Total Clicks", count: 0 },
        bookings: { description: "Bookings via Affiliate", count: 0 },
        paid: { description: "Paid Commission", count: 0 },
        payable: { description: "Pending Commission", count: 0 },
    });
    const [openPayment, setOpenPayment] = useState(false);
    const [amount, setAmount] = useState(0);
    const [openEnquiries, setOpenEnquiries] = useState(false);
    const [selectedAffiliateId, setSelectedAffiliateId] = useState(null);
    const [copiedLink, setCopiedLink] = useState(null);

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
                    const lastPaidDesc = data.last_paid_date ? "Last Paid " + lastPaid : "Paid Commission";
                    const paymentDueDesc = data.latest_unpaid_due_date ? "Payment Due " + paymentDue : "Pending Payment";
                    setStats((prev) => ({
                        total: { ...prev.total, count: data?.affiliate_count || 0 },
                        // clicks: { ...prev.clicks, count: data?.total_clicks || 0 },
                        bookings: { ...prev.bookings, count: data?.bookings_count || 0 },
                        paid: { ...prev.paid, description: lastPaidDesc, count: "$" + formatMoney(data?.paid_commission) },
                        payable: { ...prev.payable, description: paymentDueDesc, count: "$" + formatMoney(data?.commission_payable) }
                    }));
                }
            })
    };

    const loadAffiliateBookings = async () => {
        axios.get('/api/affiliate/recent')
            .then(async (res) => {
                if (res.data.success) {
                    var data = res.data.data;
                    data = await getCloudinaryImageList(data);
                    setRecentAffiliates(data);
                }
            })
    };

    const loadTopPackages = async () => {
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
    }, []);

    useEffect(() => {
        loadAffiliateBookings();
        loadTopPackages();
    }, []);

    const viewAllLinks = () => {
        navigate('/affiliate/links')
    }

    const handleClosePayment = () => {
        setOpenPayment(false);
        loadAffiliateBookings();
    }

    const copy = async (value) => {
        const link = `${process.env.REACT_APP_URL}/${value}`;
        await navigator.clipboard.writeText(link);
        setCopiedLink(value);
    }


    return (
        <div className="affiliate-page">
            <CustomDialog
                maxWidth="sm"
                open={openPayment}
                onClose={() => setOpenPayment(false)}
                closeIcon={true}
            >
                <AffiliatePayment amount={amount} onClose={() => setOpenPayment(false)} onSuccess={handleClosePayment} />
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

            <div className="affiliate-stats">
                {STATUSES.map(s => (
                    <div key={s} className={`affiliate-stat ${s}`}>
                        <h2>
                            {stats[s].count || 0}
                        </h2>
                        <p>
                            {stats[s].description}
                            {/* <br/>
                            {stats[s].subDesc && (
                                <span>{stats[s].subDesc}</span>
                            )}*/}
                        </p>

                    </div>
                ))}
            </div>

            <div className="primary-actions">
                <p className="affiliate-section-header">✨ PRIMARY ACTIONS</p>
                <div className="buttons">
                    <button className="btn-secondary" onClick={() => navigate("/affiliate/generate")}>Generate Link</button>
                    <button className="btn-secondary" onClick={viewAllLinks}>View All Affiliate Links</button>
                    <button className="btn-secondary" onClick={() => navigate("/affiliate/payments-history")}>Earnings & Payment Histories</button>

                </div>
            </div>

            <div className="affiliate-table-wrapper">
                <p className="affiliate-section-header">🔥 Top Affiliate Booked Package</p>
                <table className="affiliate-table">
                    <thead>
                        <tr>
                            <th>#</th>
                            <th>Package</th>
                            <th>Bookings</th>
                            <th>Total Booking Value</th>
                            <th>Total Comm.</th>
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
                                    {affiliate.commission_earned > 0 &&
                                        <>
                                            <b>${formatMoney(affiliate.commission_earned)}</b>
                                            <span className="status-pill paid ms-2 mb-2">Paid</span>
                                            <br />
                                        </>
                                    }
                                    {affiliate.commission_payable > 0 &&
                                        <>
                                            <b>${formatMoney(affiliate.commission_payable)}</b>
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
                                <th>Content Creator</th>
                                <th>Package</th>
                                <th>Comm. Rate</th>
                                <th>Bookings</th>
                                {/* <th>Creator (30%)</th>
                                <th>Tripmate (70%)</th> */}
                                <th>Total Comm.</th>
                                {/* <th>Clicks</th> */}
                                {/* <th>Enquiries</th> */}
                                <th></th>
                            </tr>
                        </thead>
                        <tbody>
                            {recentAffiliates.map((affiliate, index) => (
                                <tr key={affiliate.id} className="affiliate-main-row">
                                    <td><b>{index + 1}</b></td>
                                    <td>
                                        <span className="d-flex">
                                            <Avatar className="avatar" src={affiliate.profile_photo} />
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
                                                <b>{affiliate.partner_name}</b> (<i>@{affiliate.partner_username}</i>) <br />
                                                <p>{affiliate.partner_email}</p>
                                                <p>
                                                    Comm. Earned
                                                    <span className="earnings">${formatMoney(affiliate.creator_commission_earned)}</span>
                                                </p>
                                            </span>
                                        </span>
                                    </td>
                                    <td>
                                        <span>
                                            <img className="package-image" src={affiliate.package_cover_url} alt={affiliate.package_name} /> <br />
                                            <b>{affiliate.package_name}</b>
                                            <p>{affiliate.package_style}</p>
                                            <p>{affiliate.package_destination} ({affiliate.package_days} days {affiliate.package_nights} nights)</p>
                                            <p>{affiliate.package_price > 0  ? `$${formatMoney(affiliate.package_price)}`: affiliate.pricing_note}</p>
                                        </span>
                                    </td>
                                    <td>
                                        <p>{affiliate.commission_rate}%</p>
                                    </td>
                                    {/* <td>
                                        {affiliate.creator_commission_earned > 0 &&
                                            <p>${affiliate.creator_commission_earned} earned</p>
                                        }
                                        {affiliate.creator_commission_payable > 0 &&
                                            <p>${affiliate.creator_commission_payable} payable</p>
                                        }
                                    </td>
                                    <td>
                                        {affiliate.tripmate_commission_earned > 0 &&
                                            <p>${affiliate.tripmate_commission_earned} earned</p>
                                        }
                                        {affiliate.tripmate_commission_payable > 0 &&
                                            <p>${affiliate.tripmate_commission_payable} payable</p>
                                        }
                                    </td> */}
                                    <td>
                                        <b>{affiliate.bookings} {affiliate.bookings > 1 ? "bookings" : "booking"}</b> <br />
                                        <b>{affiliate.total_booking_value > 0 && <span>@ ${formatMoney(affiliate.total_booking_value)}</span>}</b>
                                    </td>
                                    <td>
                                        {affiliate.commission_earned > 0 &&
                                            <>
                                                <b>${formatMoney(affiliate.commission_earned)}</b>
                                                <span className="status-pill paid ms-2 mb-2">Paid</span>
                                                <br />
                                            </>
                                        }
                                        {affiliate.commission_payable > 0 &&
                                            <>
                                                <b>${formatMoney(affiliate.commission_payable)}</b>
                                                <span className="status-pill partial ms-2 mb-2">Pending</span>
                                            </>
                                        }
                                    </td>
                                    {/* <td>
                                        {(affiliate.commission_earned > 0 || affiliate.commission_payable > 0) && (() => {
                                            let status = "";

                                            if (affiliate.commission_earned > 0 && Number(affiliate.commission_payable) === 0) {
                                                status = "paid";
                                            } else if (Number(affiliate.commission_earned) === 0 && affiliate.commission_payable > 0) {
                                                status = "unpaid";
                                            } else if (Number(affiliate.commission_earned) > 0 && Number(affiliate.commission_payable) > 0) {
                                                status = "partial";
                                            }

                                            return (
                                                <span className={`status-pill ${status}`}>
                                                    {status}
                                                </span>
                                            );
                                        })()}
                                    </td> */}
                                    {/* <td>{affiliate.clicks}</td> */}
                                    {/* <td>{affiliate.enquiries}</td> */}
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
                                        {affiliate.commission_payable > 0 &&
                                            <button
                                                className="action-button blue"
                                                onClick={() => {
                                                    setAmount(affiliate);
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

                {/* <div className="enquiries-table-wrapper mt-5">
                    <span className="d-flex justify-content-between align-items-center">
                        <h5>Recent Affiliate Bookings</h5>
                        <p className="view-all">View all &gt;&gt;</p>
                    </span>
                    <table className="enquiries-table">
                        <thead>
                            <tr>
                                <th>#</th>
                                <th>Cust Name</th>
                                <th>Travel Dates</th>
                                <th>Pax</th>
                                <th>Status</th>
                                <th />
                            </tr>
                        </thead>
                        <tbody>
                            {recentAffiliateBookings.map((e, index) => (
                                <tr key={e.enquiry_id} className="enquiries-main-row">
                                    <td>{index + 1}</td>
                                    <td>{e.first_name} {e.last_name}</td>
                                    <td>{formatDate(e.departure_date)} → {formatDate(e.arrival_date)}</td>
                                    <td>{(e.adults || 0) + (e.children || 0) + (e.infants || 0)}</td>
                                    <td>
                                        <span className={`status-pill ${e.status}`}>
                                            {e.status}
                                        </span>
                                    </td>
                                    <td>
                                        <button className="action-button" onClick={() => navigate(`/agency/enquiries/${e.enquiry_id}`)}>
                                            View
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div> */}
            </div>

        </div>
    );
}
