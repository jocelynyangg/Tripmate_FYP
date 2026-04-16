import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import "../../styles/agencyEnquiries.css";
import axios from "axios";

axios.defaults.withCredentials = true;


const STATUSES = ["new", "contacted", "interested", "booked", "cancelled", "closed"];

export default function AgencyEnquiriesPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const statusParam = searchParams.get("status") || "new";
  const [activeStatus, setActiveStatus] = useState(statusParam);

  const [enquiries, setEnquiries] = useState([]);
  const [loading, setLoading] = useState(true);


  const [stats, setStats] = useState({
    new: 0,
    contacted: 0,
    interested: 0,
    booked: 0,
    closed: 0,
  });


  /* ================= HELPERS ================= */

  const formatDate = (date) => {
    if (!date) return "-";
    return new Date(date).toLocaleDateString("en-SG", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
  };

    /* ================= LIST page ================= */
  const grouped = enquiries.reduce((acc, e) => {
    if (!acc[e.enquiry_id]) {
      acc[e.enquiry_id] = {
        ...e,
        packageCount: 0
      };
    }
    acc[e.enquiry_id].packageCount += 1;
    return acc;
  }, {});

  const uniqueEnquiries = Object.values(grouped);


  /* ================= LOADERS ================= */

  const loadStats = async () => {
    const res = await axios.get(
      "/enquiries/agency/stats"
    );
    setStats(res.data);
  };


  const loadEnquiries = async () => {
    setLoading(true);
    const res = await axios.get(
      `/enquiries/agency?status=${activeStatus}`
    );
    setEnquiries(Array.isArray(res.data) ? res.data : []);
    setLoading(false);
  };


  useEffect(() => {
    loadStats();
  }, []);

  useEffect(() => {
    setActiveStatus(statusParam);
  }, [statusParam]);

  useEffect(() => {
    loadEnquiries();
  }, [activeStatus]);

  const switchStatus = (status) => {
    setSearchParams({ status });
  };


  const createTripFromList = async (enquiryId) => {
    try {
      const res = await axios.post(
        `/api/trip/from-enquiry/${enquiryId}`
      );

      if (!res.data?.trip_id) {
        throw new Error(res.data?.msg || "Failed to create trip");
      }

      navigate(`/trip/plan/${res.data.trip_id}`);
    } catch (err) {
      alert(err.response?.data?.msg || err.message);
    }
  };



  /* ================= RENDER ================= */

  return (
    <div className="agency-enquiries-page">

      {/* HEADER */}
      <div className="page-header">
        <h1>Enquiries</h1>
        <p>Manage traveller enquiries and convert them into trips.</p>
      </div>

      {/* STATS */}
      <div className="enquiry-stats">
        {STATUSES.map(s => (
          <div
            key={s}
            className={`enquiry-stat ${s} ${activeStatus === s ? "active" : ""}`}
            onClick={() => switchStatus(s)}
          >
            <h2>{stats[s]}</h2>
            <p>{s}</p>
          </div>
        ))}
      </div>

      {/* TABLE */}
      <div className="enquiries-table-wrapper">
        {loading ? (
          <p>Loading enquiries…</p>
        ) : (
          <table className="enquiries-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Cust Name</th>
                <th>Travel Dates</th>
                <th>Pax</th>
                <th>Interested Packages</th>
                <th>Status</th>
                <th className="actions-header">Actions</th>
              </tr>
            </thead>
            <tbody>
            {uniqueEnquiries.map((e, index) => {
              return (
                <tr key={e.enquiry_id} className="enquiry-main-row">
                  <td>{index + 1}</td>
                  <td><strong>{e.first_name} {e.last_name}</strong></td>
                  <td>{formatDate(e.departure_date)} → {formatDate(e.arrival_date)}</td>
                  <td>{(e.adults || 0) + (e.children || 0) + (e.infants || 0)}</td>
                  <td>
                    <strong>{e.packageCount}</strong>{" "}
                    package{e.packageCount > 1 ? "s" : ""}
                  </td>
                  <td className="status-cell">
                    <span className={`status-pill ${e.status}`}>
                      {e.status}
                    </span>
                  </td>
                    <td className="actions-cell">
                      <div className="actions-inner">
                        <button
                          className="btn-secondary"
                          onClick={() => navigate(`/agency/enquiries/${e.enquiry_id}`)}
                        >
                          View Enquiry
                        </button>

                        {e.status === "booked" && !e.trip_id && (
                        <button
                          className="btn-primary"
                          onClick={() => createTripFromList(e.enquiry_id)}
                        >
                          Create Trip
                        </button>

                        )}

                        {e.status === "booked" && e.trip_id && (
                          <button
                            className="btn-primary"
                            onClick={() => navigate(`/trip/plan/${e.trip_id}`)}
                          >
                            View Trip
                          </button>
                        )}
                      </div>
                    </td>
                </tr>
              );
            })}
            </tbody>
          </table>
        )}
      </div>

    </div>
  );
}
