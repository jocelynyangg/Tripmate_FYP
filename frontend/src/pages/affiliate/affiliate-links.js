import { useEffect, useState } from "react";
import "../../styles/affiliate.css";
import axios from "axios";
import { Avatar, Tooltip } from "@mui/material";
import { formatMoney, getCloudinaryImageList } from "../../common/utils";
import { MdArrowBack, MdCopyAll } from "react-icons/md";
import { useNavigate } from "react-router-dom";
import CustomDialog from "../../components/custom-dialog";
import AffiliatePayment from "../../components/affiliate/payment";
import Snackbar from "../../components/snackbar";
import AffiliateEnquiriesBookings from "./affiliate-bookings";

export default function AffiliateLinks() {
    const navigate = useNavigate();
    const [allAffiliateLinks, setAllAffiliateLinks] = useState([]);
    const [openPayment, setOpenPayment] = useState(false);
    const [amount, setAmount] = useState(0);
    const [snackbar, setSnackbar] = useState({ open: false });
    const [openEnquiries, setOpenEnquiries] = useState(false);
    const [selectedAffiliateId, setSelectedAffiliateId] = useState(null);
    const [copiedLink, setCopiedLink] = useState(null);
    const user = JSON.parse(sessionStorage.getItem("user"));
    const isAgency = user?.group_id === 2 || user?.role === "agency";

    const handleCloseSnackbar = () => {
        setSnackbar(prev => ({ ...prev, open: false }));
    };


    const loadAffiliate = async () => {
        axios.get('/api/affiliate/all')
            .then(async (res) => {
                if (res.data.success) {
                    var data = res.data.data;
                    data = await getCloudinaryImageList(data);
                    setAllAffiliateLinks(data);
                }
            })
    };

    useEffect(() => {
        loadAffiliate();
    }, []);

    const handleClosePayment = (value) => {
        setSnackbar({ open: true, message: value.msg, severity: "success", autoHideDuration: 5000 })
        setOpenPayment(false);
        loadAffiliate();
    }

    const copy = async (value) => {
        const link = `${process.env.REACT_APP_URL}/${value}`;
        await navigator.clipboard.writeText(link);
        setCopiedLink(value);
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
            <CustomDialog
                maxWidth="lg"
                open={openEnquiries}
                onClose={() => setOpenEnquiries(false)}
                closeIcon={true}
            >
                <AffiliateEnquiriesBookings affiliateId={selectedAffiliateId} />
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
                    <h3>All Affiliate Links</h3>
                    <p>All generated links.</p>
                </span>
                {/* <button className="action-button blue" style={{ height: "fit-content" }} onClick={() => navigate('/affiliate/generate')}>
                    <MdAdd /> Generate new Link
                </button> */}
            </div>

            <div className="affiliate-table-wrapper">
                <table className="affiliate-table">
                    <thead>
                        <tr>
                            <th>#</th>
                            <th>{isAgency ? "Content Creator" : "Travel Agency"}</th>
                            <th>Package</th>
                            <th>Bookings</th>
                            <th>Comm. Rate</th>
                            <th>{isAgency ? "Total Comm." : "Your Comm."}</th>
                            {/* <th>Payment Status</th> */}
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                        {allAffiliateLinks.map((affiliate, index) => (
                            <tr key={affiliate.id} className="affiliate-main-row">
                                <td><b>{index + 1}</b></td>
                                <td>
                                    <span className="d-flex">
                                        <Avatar className="avatar" src={isAgency ? affiliate.profile_photo : affiliate.agency_profile_photo} />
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
                                            <b>{isAgency ? affiliate.partner_name : affiliate.agency_name}</b> (<i>@{isAgency ? affiliate.partner_username : affiliate.agency_username}</i>) <br />
                                            <p>{isAgency ? affiliate.partner_email : affiliate.agency_email}</p>
                                            {isAgency &&
                                                <p>
                                                    Comm. Earned
                                                    <span className="earnings">${formatMoney(affiliate.creator_commission_earned)}</span>
                                                </p>
                                            }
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
                                {!isAgency ?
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
                                    :
                                    // <td>
                                    //     <b>${(Number(affiliate.total_creator_earned)).toFixed(2) || (0).toFixed(2)}</b>
                                    // </td>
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
                                                <span className="status-pill partial ms-2 mb-2">pending</span>
                                            </>
                                        }
                                    </td>
                                }
                                {/* <td>
                                    {(affiliate.commission_earned > 0 || affiliate.commission_payable > 0) && (() => {
                                        let status = "";

                                        if (affiliate.commission_earned > 0 && Number(affiliate.commission_payable) === 0) {
                                            status = "paid";
                                        } else if (Number(affiliate.commission_earned) === 0 && affiliate.commission_payable > 0) {
                                            status = "unpaid";
                                        } else if (affiliate.commission_earned > 0 && affiliate.commission_payable > 0) {
                                            status = "partial";
                                        }

                                        return (
                                            <span className={`status-pill ${status}`}>
                                                {status}
                                            </span>
                                        );
                                    })()}
                                </td> */}
                                {/* <td>{affiliate.clicks}</td>
                                <td>{affiliate.enquiries}</td> */}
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
                                    {(isAgency && affiliate.commission_payable > 0) &&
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

        </div>
    );
}
