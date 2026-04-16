import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../../styles/agencyDashboard.css";
import axios from "axios";

axios.defaults.withCredentials = true;

export default function AgencyDashboard() {
  const navigate = useNavigate();

  const [packages, setPackages] = useState([]);
  const [loadingPackages, setLoadingPackages] = useState(true);

const [enquiryStats, setEnquiryStats] = useState({
  new: 0,
  contacted: 0,
  interested: 0,
  booked: 0,
  cancelled: 0,
  closed: 0
});


  /* FETCH PACKAGES */
  useEffect(() => {
    const loadPackages = async () => {
      try {
        const res = await axios.get("/packages");
        setPackages(Array.isArray(res.data) ? res.data : []);
      } catch {
        setPackages([]);
      } finally {
        setLoadingPackages(false);
      }
    };

    loadPackages();
  }, []);


  /* FETCH ENQUIRY STATS */
  useEffect(() => {
    const loadEnquiryStats = async () => {
      try {
        const res = await axios.get(
          "/enquiries/agency/stats"
        );
        setEnquiryStats(res.data);
      } catch {
      }
    };

    loadEnquiryStats();
  }, []);


  const draftCount = packages.filter(p => p.status === "draft").length;
  const listedCount = packages.filter(p => p.status === "listed").length;
  const unlistedCount = packages.filter(p => p.status === "unlisted").length;

  return (
    <div className="agency-dashboard">

      {/* HEADER */}
      <div className="dashboard-header">
        <h1>Agency Dashboard</h1>
        <p>Quick overview of packages and traveller enquiries.</p>
      </div>

      {/* PACKAGES OVERVIEW (LIGHT) */}
      <section>
        <h3 className="section-title"> Manage Travel Packages</h3>

        <div className="dashboard-metrics packages-metrics">
          <div
            className="metric-card clickable"
            onClick={() => navigate("/agency/packages?status=draft")}
          >
            <span className="metric-value stat-draft">{draftCount}</span>
            <span className="metric-label">Draft</span>
          </div>

          <div
            className="metric-card clickable"
            onClick={() => navigate("/agency/packages?status=listed")}
          >
            <span className="metric-value stat-listed">{listedCount}</span>
            <span className="metric-label">Public</span>
          </div>

          <div
            className="metric-card clickable"
            onClick={() => navigate("/agency/packages?status=unlisted")}
          >
            <span className="metric-value stat-unlisted">{unlistedCount}</span>
            <span className="metric-label">Unlisted</span>
          </div>
        </div>
      </section>

      {/* ENQUIRIES OVERVIEW (FOCUS AREA) */}
      <section className="dashboard-section">
        <h3 className="section-title">
          Manage Enquiries
        </h3>

        <div className="dashboard-metrics">

          <div
            className="metric-card highlight clickable"
            onClick={() => navigate("/agency/enquiries?status=new")}
          >
            <span className="metric-value stat-new">{enquiryStats.new}</span>
            <span className="metric-label">New</span>
          </div>

          <div
            className="metric-card clickable muted"
            onClick={() => navigate("/agency/enquiries?status=contacted")}
          >
            <span className="metric-value stat-contacted">
              {enquiryStats.contacted}
            </span>
            <span className="metric-label">Contacted</span>
          </div>

          <div
            className="metric-card clickable muted"
            onClick={() => navigate("/agency/enquiries?status=interested")}
          >
            <span className="metric-value stat-interested">
              {enquiryStats.interested}
            </span>
            <span className="metric-label">Interested</span>
          </div>

          <div
            className="metric-card clickable muted"
            onClick={() => navigate("/agency/enquiries?status=booked")}
          >
            <span className="metric-value stat-booked">
              {enquiryStats.booked}
            </span>
            <span className="metric-label">Booked</span>
          </div>

          <div
            className="metric-card clickable muted"
            onClick={() => navigate("/agency/enquiries?status=cancelled")}
          >
            <span className="metric-value stat-cancelled">
              {enquiryStats.cancelled}
            </span>
            <span className="metric-label">Cancelled</span>
          </div>



          <div
            className="metric-card clickable muted"
            onClick={() => navigate("/agency/enquiries?status=closed")}
          >
            <span className="metric-value stat-closed">
              {enquiryStats.closed}
            </span>
            <span className="metric-label">Closed</span>
          </div>

        </div>
      </section>

    </div>
  );
}
