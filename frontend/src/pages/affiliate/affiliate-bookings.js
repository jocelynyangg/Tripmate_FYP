import { useEffect, useState } from "react";
import "../../styles/affiliate.css";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { formatMoney } from "../../common/utils";

export default function AffiliateBookings({ affiliateId }) {
    const user = JSON.parse(sessionStorage.getItem("user"));
    const isAgency = user?.group_id === 2 || user?.role === "agency";
    const navigate = useNavigate();
    const [affiliateBookings, setAffiliateBookings] = useState([]);

    const formatDate = (date) => {
        if (!date) return "-";
        return new Date(date).toLocaleDateString("en-SG", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
    };

    const loadAffiliateBookings = async () => {
        const affiliate_id = affiliateId;
        axios.get(`/api/affiliate/bookings/${affiliate_id}`)
            .then((res) => {
                if (res.data.success) {
                    const data = res.data.data;
                    setAffiliateBookings(data);
                }
            })
    };

    useEffect(() => {
        loadAffiliateBookings();
    }, [affiliateId]);

    return (
        <div className="enquiries">
            <div className="page-header flex-direction-column mt-0">
                <span>
                    <h3>Affiliate Bookings</h3>
                    <p>All bookings created via affiliate link.</p>
                </span>
            </div>

            <div className="enquiries-table-wrapper">
                <table className="enquiries-table">
                    <thead>
                        <tr>
                            <th>#</th>
                            <th>Cust Name</th>
                            <th>Travel Dates</th>
                            <th>Pax</th>
                            <th>Booking Value</th>
                            <th>Comm. Rate</th>
                            <th>{isAgency ? "Total Comm." : "Your Comm."}</th>
                            <th>Status</th>
                            {isAgency && (
                                <th />
                            )}
                        </tr>
                    </thead>
                    <tbody>
                        {affiliateBookings.map((e, index) => (
                            <tr key={e.enquiry_id} className="enquiries-main-row">
                                <td>{index + 1}</td>
                                <td>{e.first_name} {e.last_name}</td>
                                <td>{formatDate(e.departure_date)} → {formatDate(e.arrival_date)}</td>
                                <td>{(e.adults || 0) + (e.children || 0) + (e.infants || 0)}</td>
                                <td><b>${formatMoney(e.total_booking_value)}</b></td>
                                <td>{e.commission_rate}%</td>
                                <td>
                                    {isAgency ?
                                        <b>${formatMoney(e.total_commission)}</b> :
                                        <b>${formatMoney(e.total_creator_commission)}</b>                             
                                    }
                                </td>
                                <td>
                                    <span className={`status-pill ${e.status}`}>
                                        {e.status}
                                    </span>
                                </td>
                                {isAgency && (
                                    <td>
                                        <button className="action-button" onClick={() => navigate(`/agency/enquiries/${e.id}`)}>
                                            View
                                        </button>
                                    </td>
                                )}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

        </div>
    );
}
