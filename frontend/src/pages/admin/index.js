import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import Snackbar from "../../components/snackbar";
import { MdBusiness, MdBugReport, MdDashboard, MdAdd, MdRefresh, MdHealthAndSafety, MdHistory, MdMenu, MdClose, MdLogout } from "react-icons/md";

export default function AdminDashboard() {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState("dashboard");
    const [snackbar, setSnackbar] = useState({ open: false });
    
    // Dashboard stats
    const [stats, setStats] = useState({
        totalUsers: 0,
        travelAgencies: 0,
        openBugReports: 0,
        totalTrips: 0
    });
    
    // Travel Agency
    const [travelAgencies, setTravelAgencies] = useState([]);
    const [showCreateForm, setShowCreateForm] = useState(false);
    const [newAgency, setNewAgency] = useState({ name: "", username: "", email: "", password: "" });
    const [creating, setCreating] = useState(false);
    
    // Bug Reports
    const [bugReports, setBugReports] = useState([]);
    const [bugFilter, setBugFilter] = useState("all");

    // API Health
    const [apiHealth, setApiHealth] = useState([]);
    const [healthLoading, setHealthLoading] = useState(false);
    const healthIntervalRef = useRef(null);

    // Agency Requests
    const [agencyRequests, setAgencyRequests] = useState([]);
    const [showRequestForm, setShowRequestForm] = useState(false);
    const [newRequest, setNewRequest] = useState({ contact_email: "", agency_name: "", notes: "" });
    const [creatingRequest, setCreatingRequest] = useState(false);

    // Activity Logs
    const [activityLogs, setActivityLogs] = useState([]);
    const [logFilter, setLogFilter] = useState("all");

    // Mobile sidebar
    const [sidebarOpen, setSidebarOpen] = useState(false);

    const handleCloseSnackbar = () => setSnackbar(prev => ({ ...prev, open: false }));

    const logout = () => {
        axios.post('/api/auth/logout')
            .then((res) => {
                if (res.data.success) {
                    sessionStorage.clear();
                    navigate("/");
                }
            })
    };

    // Check if user is admin
    useEffect(() => {
        axios.get("/api/users/current")
            .then(res => {
                if (res.data.success) {
                    const user = res.data.data;
                    if (user.group_id !== 4) {
                        setSnackbar({ open: true, severity: "error", message: "Admin access required" });
                        setTimeout(() => navigate("/home"), 2000);
                    } else {
                        setLoading(false);
                        fetchDashboardStats();
                    }
                }
            })
            .catch(() => {
                navigate("/login");
            });
    }, [navigate]);

    const fetchDashboardStats = async () => {
        try {
            const res = await axios.get("/api/admin/dashboard");
            if (res.data.success) {
                setStats(res.data.data);
            }
        } catch (err) {
            console.error("Error fetching stats:", err);
        }
    };

    const fetchTravelAgencies = async () => {
        try {
            const res = await axios.get("/api/admin/travel-agencies");
            if (res.data.success) {
                setTravelAgencies(res.data.data);
            }
        } catch (err) {
            setSnackbar({ open: true, severity: "error", message: "Error fetching travel agencies" });
        }
    };

    const fetchBugReports = async () => {
        try {
            const res = await axios.get(`/api/admin/bug-reports?status=${bugFilter}`);
            if (res.data.success) {
                setBugReports(res.data.data);
            }
        } catch (err) {
            setSnackbar({ open: true, severity: "error", message: "Error fetching bug reports" });
        }
    };

    const fetchApiHealth = async () => {
        setHealthLoading(true);
        try {
            const res = await axios.get("/api/admin/api-health");
            if (res.data.success) {
                setApiHealth(res.data.data);
            }
        } catch (err) {
            setSnackbar({ open: true, severity: "error", message: "Error fetching API health" });
        } finally {
            setHealthLoading(false);
        }
    };

    const fetchAgencyRequests = async () => {
        try {
            const res = await axios.get("/api/admin/agency-requests");
            if (res.data.success) {
                setAgencyRequests(res.data.data);
            }
        } catch (err) {
            console.error("Error fetching agency requests:", err);
        }
    };

    const fetchActivityLogs = async () => {
        try {
            const url = logFilter === "all" 
                ? "/api/admin/logs" 
                : `/api/admin/logs?actionType=${logFilter}`;
            const res = await axios.get(url);
            if (res.data.success) {
                setActivityLogs(res.data.data);
            }
        } catch (err) {
            setSnackbar({ open: true, severity: "error", message: "Error fetching activity logs" });
        }
    };

    useEffect(() => {
        if (activeTab === "travel-agencies") {
            fetchTravelAgencies();
            fetchAgencyRequests();
        } else if (activeTab === "bug-reports") {
            fetchBugReports();
        } else if (activeTab === "api-health") {
            fetchApiHealth();
            // Manual refresh only - no auto-polling to reduce DB load
        } else if (activeTab === "activity-logs") {
            fetchActivityLogs();
        }

        // Cleanup interval on tab change
        return () => {
            if (healthIntervalRef.current) {
                clearInterval(healthIntervalRef.current);
            }
        };
    }, [activeTab, bugFilter, logFilter]);

    const handleCreateAgency = async (e) => {
        e.preventDefault();
        setCreating(true);
        
        try {
            const payload = { ...newAgency };
            // If creating from a request, include requestId
            if (newAgency.requestId) {
                payload.requestId = newAgency.requestId;
            }
            
            const res = await axios.post("/api/admin/travel-agency", payload);
            if (res.data.success) {
                setSnackbar({ open: true, severity: "success", message: "Travel agency created successfully!" });
                setNewAgency({ name: "", username: "", email: "", password: "" });
                setShowCreateForm(false);
                fetchTravelAgencies();
                fetchAgencyRequests();
                fetchDashboardStats();
            }
        } catch (err) {
            setSnackbar({ 
                open: true, 
                severity: "error", 
                message: err.response?.data?.msg || "Error creating travel agency" 
            });
        } finally {
            setCreating(false);
        }
    };

    const handleCreateAgencyRequest = async (e) => {
        e.preventDefault();
        setCreatingRequest(true);
        
        try {
            const res = await axios.post("/api/admin/agency-requests", newRequest);
            if (res.data.success) {
                setSnackbar({ open: true, severity: "success", message: "Agency request created!" });
                setNewRequest({ contact_email: "", agency_name: "", notes: "" });
                setShowRequestForm(false);
                fetchAgencyRequests();
            }
        } catch (err) {
            setSnackbar({ 
                open: true, 
                severity: "error", 
                message: err.response?.data?.msg || "Error creating request" 
            });
        } finally {
            setCreatingRequest(false);
        }
    };

    const handleCreateFromRequest = (request) => {
        setNewAgency({
            name: request.agency_name || "",
            username: "",
            email: request.contact_email || "",
            password: "",
            requestId: request.request_id
        });
        setShowCreateForm(true);
    };

    const handleUpdateRequestStatus = async (requestId, status) => {
        try {
            const res = await axios.put(`/api/admin/agency-requests/${requestId}`, { status });
            if (res.data.success) {
                setSnackbar({ open: true, severity: "success", message: "Request status updated" });
                fetchAgencyRequests();
            }
        } catch (err) {
            setSnackbar({ open: true, severity: "error", message: "Error updating request status" });
        }
    };

    const handleUpdateBugStatus = async (reportId, newStatus) => {
        try {
            const res = await axios.put(`/api/admin/bug-reports/${reportId}`, { status: newStatus });
            if (res.data.success) {
                setSnackbar({ open: true, severity: "success", message: "Bug report updated" });
                fetchBugReports();
                fetchDashboardStats();
            }
        } catch (err) {
            setSnackbar({ open: true, severity: "error", message: "Error updating bug report" });
        }
    };

    const handleDeleteBugReport = async (reportId) => {
        if (!window.confirm("Are you sure you want to delete this bug report?")) return;
        
        try {
            const res = await axios.delete(`/api/admin/bug-reports/${reportId}`);
            if (res.data.success) {
                setSnackbar({ open: true, severity: "success", message: "Bug report deleted" });
                fetchBugReports();
                fetchDashboardStats();
            }
        } catch (err) {
            setSnackbar({ open: true, severity: "error", message: "Error deleting bug report" });
        }
    };

    if (loading) {
        return (
            <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100vh" }}>
                <p>Loading...</p>
            </div>
        );
    }

    return (
        <div style={{ minHeight: "100vh", background: "#f5f5f5" }}>
            <Snackbar
                open={snackbar.open}
                message={snackbar.message}
                severity={snackbar.severity}
                onClose={handleCloseSnackbar}
            />

            {/* Mobile sidebar toggle */}
            <button 
                className="admin-sidebar-toggle"
                onClick={() => setSidebarOpen(!sidebarOpen)}
            >
                {sidebarOpen ? <MdClose /> : <MdMenu />}
            </button>

            {/* Mobile overlay */}
            <div 
                className={`admin-sidebar-overlay ${sidebarOpen ? 'open' : ''}`}
                onClick={() => setSidebarOpen(false)}
            />

            <div className="admin-container">
                {/* Sidebar */}
                <div className={`admin-sidebar ${sidebarOpen ? 'open' : ''}`}>
                    <h2 style={{ color: "#fff", padding: "0 20px", marginBottom: "30px" }}>
                        🛠️ Admin Panel
                    </h2>
                    
                    <nav>
                        {[
                            { id: "dashboard", label: "Dashboard", icon: <MdDashboard /> },
                            { id: "travel-agencies", label: "Travel Agencies", icon: <MdBusiness /> },
                            { id: "bug-reports", label: "Bug Reports", icon: <MdBugReport /> },
                            { id: "api-health", label: "API Health", icon: <MdHealthAndSafety /> },
                            { id: "activity-logs", label: "Activity Logs", icon: <MdHistory /> },
                        ].map(item => (
                            <button
                                key={item.id}
                                onClick={() => {
                                    setActiveTab(item.id);
                                    setSidebarOpen(false);
                                }}
                                style={{
                                    width: "100%",
                                    padding: "12px 20px",
                                    background: activeTab === item.id ? "#46CDCF" : "transparent",
                                    border: "none",
                                    color: "#fff",
                                    textAlign: "left",
                                    cursor: "pointer",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "10px",
                                    fontSize: "0.95rem"
                                }}
                            >
                                {item.icon} {item.label}
                            </button>
                        ))}
                        
                        {/* Logout Button */}
                        <button
                            onClick={logout}
                            style={{
                                width: "100%",
                                padding: "12px 20px",
                                background: "#e74c3c",
                                border: "none",
                                borderTop: "1px solid rgba(255,255,255,0.1)",
                                color: "#fff",
                                textAlign: "left",
                                cursor: "pointer",
                                display: "flex",
                                alignItems: "center",
                                gap: "10px",
                                fontSize: "0.95rem",
                                marginTop: "20px"
                            }}
                        >
                            <MdLogout /> Logout
                        </button>
                    </nav>
                </div>

                {/* Main Content */}
                <div className="admin-main-content">
                    
                    {/* Dashboard Tab */}
                    {activeTab === "dashboard" && (
                        <div>
                            <h1 style={{ marginBottom: "30px" }}>Dashboard</h1>
                            <div className="admin-stats-grid">
                                {[
                                    { label: "Total Users", value: stats.totalUsers, color: "#3498db" },
                                    { label: "Travel Agencies", value: stats.travelAgencies, color: "#9b59b6" },
                                    { label: "Open Bug Reports", value: stats.openBugReports, color: "#e74c3c" },
                                    { label: "Total Trips", value: stats.totalTrips, color: "#2ecc71" },
                                ].map((stat, i) => (
                                    <div key={i} className="admin-stat-card">
                                        <p style={{ margin: 0, color: "#666", fontSize: "0.9rem" }}>{stat.label}</p>
                                        <h2 style={{ margin: "8px 0 0", color: stat.color }}>{stat.value}</h2>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Travel Agencies Tab */}
                    {activeTab === "travel-agencies" && (
                        <div>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
                                <h1 style={{ margin: 0 }}>Travel Agencies</h1>
                                <button
                                    onClick={() => setShowCreateForm(!showCreateForm)}
                                    style={{
                                        background: "#46CDCF",
                                        color: "#fff",
                                        border: "none",
                                        padding: "10px 20px",
                                        borderRadius: "8px",
                                        cursor: "pointer",
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "8px"
                                    }}
                                >
                                    <MdAdd /> Create Travel Agency
                                </button>
                            </div>

                            {/* Create Form */}
                            {showCreateForm && (
                                <div style={{
                                    background: "#fff",
                                    padding: "24px",
                                    borderRadius: "12px",
                                    marginBottom: "20px",
                                    boxShadow: "0 2px 8px rgba(0,0,0,0.1)"
                                }}>
                                    <h3 style={{ marginTop: 0 }}>Create New Travel Agency Account</h3>
                                    <form onSubmit={handleCreateAgency}>
                                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                                            <div>
                                                <label style={{ display: "block", marginBottom: "4px", fontWeight: "500" }}>Agency Name</label>
                                                <input
                                                    type="text"
                                                    value={newAgency.name}
                                                    onChange={(e) => setNewAgency({ ...newAgency, name: e.target.value })}
                                                    required
                                                    style={{ width: "100%", padding: "10px", border: "1px solid #ddd", borderRadius: "6px" }}
                                                />
                                            </div>
                                            <div>
                                                <label style={{ display: "block", marginBottom: "4px", fontWeight: "500" }}>Username</label>
                                                <input
                                                    type="text"
                                                    value={newAgency.username}
                                                    onChange={(e) => setNewAgency({ ...newAgency, username: e.target.value })}
                                                    required
                                                    style={{ width: "100%", padding: "10px", border: "1px solid #ddd", borderRadius: "6px" }}
                                                />
                                            </div>
                                            <div>
                                                <label style={{ display: "block", marginBottom: "4px", fontWeight: "500" }}>Email</label>
                                                <input
                                                    type="email"
                                                    value={newAgency.email}
                                                    onChange={(e) => setNewAgency({ ...newAgency, email: e.target.value })}
                                                    required
                                                    style={{ width: "100%", padding: "10px", border: "1px solid #ddd", borderRadius: "6px" }}
                                                />
                                            </div>
                                            <div>
                                                <label style={{ display: "block", marginBottom: "4px", fontWeight: "500" }}>Password</label>
                                                <input
                                                    type="password"
                                                    value={newAgency.password}
                                                    onChange={(e) => setNewAgency({ ...newAgency, password: e.target.value })}
                                                    required
                                                    minLength={6}
                                                    style={{ width: "100%", padding: "10px", border: "1px solid #ddd", borderRadius: "6px" }}
                                                />
                                            </div>
                                        </div>
                                        <div style={{ marginTop: "16px", display: "flex", gap: "12px" }}>
                                            <button
                                                type="submit"
                                                disabled={creating}
                                                style={{
                                                    background: "#46CDCF",
                                                    color: "#fff",
                                                    border: "none",
                                                    padding: "10px 24px",
                                                    borderRadius: "6px",
                                                    cursor: "pointer"
                                                }}
                                            >
                                                {creating ? "Creating..." : "Create Account"}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setShowCreateForm(false)}
                                                style={{
                                                    background: "#eee",
                                                    border: "none",
                                                    padding: "10px 24px",
                                                    borderRadius: "6px",
                                                    cursor: "pointer"
                                                }}
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    </form>
                                </div>
                            )}

                            {/* Agencies List */}
                            <div className="admin-table-container" style={{
                                background: "#fff",
                                borderRadius: "12px",
                                boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
                                overflow: "auto"
                            }}>
                                <table className="admin-table" style={{ width: "100%", borderCollapse: "collapse", minWidth: "500px" }}>
                                    <thead>
                                        <tr style={{ background: "#f8f8f8" }}>
                                            <th style={{ padding: "14px", textAlign: "left" }}>ID</th>
                                            <th style={{ padding: "14px", textAlign: "left" }}>Name</th>
                                            <th style={{ padding: "14px", textAlign: "left" }}>Username</th>
                                            <th style={{ padding: "14px", textAlign: "left" }}>Email</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {travelAgencies.length === 0 ? (
                                            <tr>
                                                <td colSpan={4} style={{ padding: "20px", textAlign: "center", color: "#888" }}>
                                                    No travel agencies found
                                                </td>
                                            </tr>
                                        ) : (
                                            travelAgencies.map(agency => (
                                                <tr key={agency.id} style={{ borderTop: "1px solid #eee" }}>
                                                    <td style={{ padding: "14px" }}>{agency.id}</td>
                                                    <td style={{ padding: "14px" }}>{agency.name}</td>
                                                    <td style={{ padding: "14px" }}>{agency.username}</td>
                                                    <td style={{ padding: "14px" }}>{agency.email}</td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {/* Agency Requests Section */}
                            <div style={{ marginTop: "40px" }}>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
                                    <h2 style={{ margin: 0 }}>Agency Requests</h2>
                                    <button
                                        onClick={() => setShowRequestForm(!showRequestForm)}
                                        style={{
                                            background: "#9b59b6",
                                            color: "#fff",
                                            border: "none",
                                            padding: "10px 20px",
                                            borderRadius: "8px",
                                            cursor: "pointer",
                                            display: "flex",
                                            alignItems: "center",
                                            gap: "8px"
                                        }}
                                    >
                                        <MdAdd /> New Request
                                    </button>
                                </div>

                                {/* Create Request Form */}
                                {showRequestForm && (
                                    <div style={{
                                        background: "#fff",
                                        padding: "24px",
                                        borderRadius: "12px",
                                        marginBottom: "20px",
                                        boxShadow: "0 2px 8px rgba(0,0,0,0.1)"
                                    }}>
                                        <h3 style={{ marginTop: 0 }}>Log Agency Request</h3>
                                        <p style={{ color: "#666", fontSize: "0.9rem" }}>
                                            Use this to track agency requests from emails before creating accounts.
                                        </p>
                                        <form onSubmit={handleCreateAgencyRequest}>
                                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                                                <div>
                                                    <label style={{ display: "block", marginBottom: "4px", fontWeight: "500" }}>Email *</label>
                                                    <input
                                                        type="email"
                                                        value={newRequest.contact_email}
                                                        onChange={(e) => setNewRequest({ ...newRequest, contact_email: e.target.value })}
                                                        required
                                                        placeholder="Agency contact email"
                                                        style={{ width: "100%", padding: "10px", border: "1px solid #ddd", borderRadius: "6px" }}
                                                    />
                                                </div>
                                                <div>
                                                    <label style={{ display: "block", marginBottom: "4px", fontWeight: "500" }}>Agency Name</label>
                                                    <input
                                                        type="text"
                                                        value={newRequest.agency_name}
                                                        onChange={(e) => setNewRequest({ ...newRequest, agency_name: e.target.value })}
                                                        placeholder="Optional"
                                                        style={{ width: "100%", padding: "10px", border: "1px solid #ddd", borderRadius: "6px" }}
                                                    />
                                                </div>
                                            </div>
                                            <div style={{ marginTop: "16px" }}>
                                                <label style={{ display: "block", marginBottom: "4px", fontWeight: "500" }}>Notes</label>
                                                <textarea
                                                    value={newRequest.notes}
                                                    onChange={(e) => setNewRequest({ ...newRequest, notes: e.target.value })}
                                                    placeholder="Email reference, requirements, etc."
                                                    rows={3}
                                                    style={{ width: "100%", padding: "10px", border: "1px solid #ddd", borderRadius: "6px", resize: "vertical" }}
                                                />
                                            </div>
                                            <div style={{ marginTop: "16px", display: "flex", gap: "12px" }}>
                                                <button
                                                    type="submit"
                                                    disabled={creatingRequest}
                                                    style={{
                                                        background: "#9b59b6",
                                                        color: "#fff",
                                                        border: "none",
                                                        padding: "10px 24px",
                                                        borderRadius: "6px",
                                                        cursor: "pointer"
                                                    }}
                                                >
                                                    {creatingRequest ? "Creating..." : "Create Request"}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setShowRequestForm(false)}
                                                    style={{
                                                        background: "#eee",
                                                        border: "none",
                                                        padding: "10px 24px",
                                                        borderRadius: "6px",
                                                        cursor: "pointer"
                                                    }}
                                                >
                                                    Cancel
                                                </button>
                                            </div>
                                        </form>
                                    </div>
                                )}

                                {/* Requests List */}
                                <div className="admin-table-container" style={{
                                    background: "#fff",
                                    borderRadius: "12px",
                                    boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
                                    overflow: "auto"
                                }}>
                                    <table className="admin-table" style={{ width: "100%", borderCollapse: "collapse", minWidth: "700px" }}>
                                        <thead>
                                            <tr style={{ background: "#f8f8f8" }}>
                                                <th style={{ padding: "14px", textAlign: "left" }}>Email</th>
                                                <th style={{ padding: "14px", textAlign: "left" }}>Agency Name</th>
                                                <th style={{ padding: "14px", textAlign: "left" }}>Status</th>
                                                <th style={{ padding: "14px", textAlign: "left" }}>Notes</th>
                                                <th style={{ padding: "14px", textAlign: "left" }}>Created</th>
                                                <th style={{ padding: "14px", textAlign: "left" }}>Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {agencyRequests.length === 0 ? (
                                                <tr>
                                                    <td colSpan={6} style={{ padding: "20px", textAlign: "center", color: "#888" }}>
                                                        No agency requests found
                                                    </td>
                                                </tr>
                                            ) : (
                                                agencyRequests.map(request => (
                                                    <tr key={request.request_id} style={{ borderTop: "1px solid #eee" }}>
                                                        <td style={{ padding: "14px" }}>{request.contact_email}</td>
                                                        <td style={{ padding: "14px" }}>{request.agency_name || "-"}</td>
                                                        <td style={{ padding: "14px" }}>
                                                            <select
                                                                value={request.status}
                                                                onChange={(e) => handleUpdateRequestStatus(request.request_id, e.target.value)}
                                                                style={{
                                                                    padding: "6px 10px",
                                                                    borderRadius: "4px",
                                                                    border: "1px solid #ddd",
                                                                    background: request.status === "pending" ? "#fff3e0" :
                                                                               request.status === "contacted" ? "#e3f2fd" :
                                                                               request.status === "completed" ? "#e8f5e9" : "#f5f5f5"
                                                                }}
                                                            >
                                                                <option value="pending">Pending</option>
                                                                <option value="contacted">Contacted</option>
                                                                <option value="completed">Completed</option>
                                                                <option value="cancelled">Cancelled</option>
                                                            </select>
                                                        </td>
                                                        <td style={{ padding: "14px", maxWidth: "200px", fontSize: "0.85rem" }}>
                                                            {request.notes || "-"}
                                                        </td>
                                                        <td style={{ padding: "14px", fontSize: "0.85rem" }}>
                                                            {new Date(request.created_at).toLocaleDateString()}
                                                        </td>
                                                        <td style={{ padding: "14px" }}>
                                                            {request.status !== "completed" && (
                                                                <button
                                                                    onClick={() => handleCreateFromRequest(request)}
                                                                    style={{
                                                                        background: "#46CDCF",
                                                                        color: "#fff",
                                                                        border: "none",
                                                                        padding: "6px 12px",
                                                                        borderRadius: "4px",
                                                                        cursor: "pointer",
                                                                        fontSize: "0.8rem"
                                                                    }}
                                                                >
                                                                    Create Account
                                                                </button>
                                                            )}
                                                            {request.status === "completed" && request.account_id && (
                                                                <span style={{ color: "#2ecc71", fontSize: "0.85rem" }}>
                                                                    ✓ Account #{request.account_id}
                                                                </span>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Bug Reports Tab */}
                    {activeTab === "bug-reports" && (
                        <div>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
                                <h1 style={{ margin: 0 }}>Bug Reports</h1>
                                <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                                    <select
                                        value={bugFilter}
                                        onChange={(e) => setBugFilter(e.target.value)}
                                        style={{ padding: "8px 12px", borderRadius: "6px", border: "1px solid #ddd" }}
                                    >
                                        <option value="all">All Status</option>
                                        <option value="open">Open</option>
                                        <option value="in_progress">In Progress</option>
                                        <option value="resolved">Resolved</option>
                                        <option value="closed">Closed</option>
                                    </select>
                                    <button
                                        onClick={fetchBugReports}
                                        style={{
                                            background: "#eee",
                                            border: "none",
                                            padding: "8px 12px",
                                            borderRadius: "6px",
                                            cursor: "pointer"
                                        }}
                                    >
                                        <MdRefresh />
                                    </button>
                                </div>
                            </div>

                            <div className="admin-table-container" style={{
                                background: "#fff",
                                borderRadius: "12px",
                                boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
                                overflow: "auto"
                            }}>
                                <table className="admin-table" style={{ width: "100%", borderCollapse: "collapse", minWidth: "650px" }}>
                                    <thead>
                                        <tr style={{ background: "#f8f8f8" }}>
                                            <th style={{ padding: "14px", textAlign: "left" }}>User</th>
                                            <th style={{ padding: "14px", textAlign: "left" }}>Description</th>
                                            <th style={{ padding: "14px", textAlign: "left" }}>Status</th>
                                            <th style={{ padding: "14px", textAlign: "left" }}>Created</th>
                                            <th style={{ padding: "14px", textAlign: "left" }}>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {bugReports.length === 0 ? (
                                            <tr>
                                                <td colSpan={5} style={{ padding: "20px", textAlign: "center", color: "#888" }}>
                                                    No bug reports found
                                                </td>
                                            </tr>
                                        ) : (
                                            bugReports.map(report => (
                                                <tr key={report.report_id} style={{ borderTop: "1px solid #eee" }}>
                                                    <td style={{ padding: "14px" }}>
                                                        <div>{report.user_name || "Anonymous"}</div>
                                                        <div style={{ fontSize: "0.8rem", color: "#888" }}>{report.email}</div>
                                                    </td>
                                                    <td style={{ padding: "14px", maxWidth: "300px" }}>{report.description}</td>
                                                    <td style={{ padding: "14px" }}>
                                                        <select
                                                            value={report.status}
                                                            onChange={(e) => handleUpdateBugStatus(report.report_id, e.target.value)}
                                                            style={{
                                                                padding: "6px 10px",
                                                                borderRadius: "4px",
                                                                border: "1px solid #ddd",
                                                                background: report.status === "open" ? "#ffebee" :
                                                                           report.status === "in_progress" ? "#fff3e0" :
                                                                           report.status === "resolved" ? "#e8f5e9" : "#f5f5f5"
                                                            }}
                                                        >
                                                            <option value="open">Open</option>
                                                            <option value="in_progress">In Progress</option>
                                                            <option value="resolved">Resolved</option>
                                                            <option value="closed">Closed</option>
                                                        </select>
                                                    </td>
                                                    <td style={{ padding: "14px", fontSize: "0.85rem" }}>
                                                        {new Date(report.created_at).toLocaleDateString()}
                                                    </td>
                                                    <td style={{ padding: "14px" }}>
                                                        <button
                                                            onClick={() => handleDeleteBugReport(report.report_id)}
                                                            style={{
                                                                background: "#e74c3c",
                                                                color: "#fff",
                                                                border: "none",
                                                                padding: "6px 12px",
                                                                borderRadius: "4px",
                                                                cursor: "pointer",
                                                                fontSize: "0.8rem"
                                                            }}
                                                        >
                                                            Delete
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* API Health Tab */}
                    {activeTab === "api-health" && (
                        <div>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
                                <h1 style={{ margin: 0 }}>API Health Status</h1>
                                <button
                                    onClick={fetchApiHealth}
                                    disabled={healthLoading}
                                    style={{
                                        background: "#46CDCF",
                                        color: "#fff",
                                        border: "none",
                                        padding: "10px 20px",
                                        borderRadius: "8px",
                                        cursor: "pointer",
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "8px"
                                    }}
                                >
                                    <MdRefresh className={healthLoading ? "spin" : ""} /> 
                                    {healthLoading ? "Checking..." : "Refresh"}
                                </button>
                            </div>
                            <p style={{ color: "#666", marginBottom: "20px" }}>
                                Click Refresh to check API status
                            </p>

                            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "20px" }}>
                                {apiHealth.map((service, index) => (
                                    <div 
                                        key={index}
                                        style={{
                                            background: "#fff",
                                            padding: "24px",
                                            borderRadius: "12px",
                                            boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
                                            borderLeft: `4px solid ${
                                                service.status === "online" ? "#2ecc71" : 
                                                service.status === "error" ? "#f39c12" : "#e74c3c"
                                            }`
                                        }}
                                    >
                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                                            <div>
                                                <h3 style={{ margin: "0 0 8px 0" }}>{service.service}</h3>
                                                <div style={{ 
                                                    display: "inline-block",
                                                    padding: "4px 12px",
                                                    borderRadius: "12px",
                                                    fontSize: "0.8rem",
                                                    fontWeight: "600",
                                                    background: service.status === "online" ? "#d4edda" : 
                                                               service.status === "error" ? "#fff3cd" : "#f8d7da",
                                                    color: service.status === "online" ? "#155724" : 
                                                           service.status === "error" ? "#856404" : "#721c24"
                                                }}>
                                                    {service.status === "online" ? "✓ Online" : 
                                                     service.status === "error" ? "⚠ Error" : "✗ Offline"}
                                                </div>
                                            </div>
                                            {service.responseTime && (
                                                <div style={{ textAlign: "right" }}>
                                                    <div style={{ fontSize: "1.5rem", fontWeight: "bold", color: "#333" }}>
                                                        {service.responseTime}ms
                                                    </div>
                                                    <div style={{ fontSize: "0.75rem", color: "#999" }}>
                                                        Response Time
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                        {service.error && (
                                            <div style={{ 
                                                marginTop: "12px", 
                                                padding: "8px", 
                                                background: "#f8d7da", 
                                                borderRadius: "4px",
                                                fontSize: "0.8rem",
                                                color: "#721c24"
                                            }}>
                                                Error: {service.error}
                                            </div>
                                        )}
                                        <div style={{ marginTop: "12px", fontSize: "0.75rem", color: "#999" }}>
                                            Last checked: {new Date(service.lastChecked).toLocaleTimeString()}
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {apiHealth.length === 0 && !healthLoading && (
                                <div style={{ 
                                    background: "#fff", 
                                    padding: "40px", 
                                    borderRadius: "12px", 
                                    textAlign: "center",
                                    color: "#666"
                                }}>
                                    Click "Refresh" to check API health status
                                </div>
                            )}

                            {healthLoading && apiHealth.length === 0 && (
                                <div style={{ 
                                    background: "#fff", 
                                    padding: "40px", 
                                    borderRadius: "12px", 
                                    textAlign: "center",
                                    color: "#666"
                                }}>
                                    Checking API health...
                                </div>
                            )}
                        </div>
                    )}

                    {/* Activity Logs Tab */}
                    {activeTab === "activity-logs" && (
                        <div>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
                                <h1 style={{ margin: 0 }}>Activity Logs</h1>
                                <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                                    <select
                                        value={logFilter}
                                        onChange={(e) => setLogFilter(e.target.value)}
                                        style={{ padding: "8px 12px", borderRadius: "6px", border: "1px solid #ddd" }}
                                    >
                                        <option value="all">All Actions</option>
                                        <option value="user_report_bug">User Report Bug</option>
                                        <option value="update_bug_status">Update Bug Status</option>
                                        <option value="delete_bug_report">Delete Bug Report</option>
                                        <option value="create_travel_agency">Create Travel Agency</option>
                                        <option value="create_agency_request">Create Agency Request</option>
                                        <option value="update_agency_request">Update Agency Request</option>
                                        <option value="recover_trip">Recover Trip</option>
                                    </select>
                                    <button
                                        onClick={fetchActivityLogs}
                                        style={{
                                            background: "#eee",
                                            border: "none",
                                            padding: "8px 12px",
                                            borderRadius: "6px",
                                            cursor: "pointer"
                                        }}
                                    >
                                        <MdRefresh />
                                    </button>
                                </div>
                            </div>

                            <div className="admin-table-container" style={{
                                background: "#fff",
                                borderRadius: "12px",
                                boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
                                overflow: "auto"
                            }}>
                                <table className="admin-table" style={{ width: "100%", borderCollapse: "collapse", minWidth: "650px" }}>
                                    <thead>
                                        <tr style={{ background: "#f8f8f8" }}>
                                            <th style={{ padding: "14px", textAlign: "left" }}>User</th>
                                            <th style={{ padding: "14px", textAlign: "left" }}>Action</th>
                                            <th style={{ padding: "14px", textAlign: "left" }}>Target</th>
                                            <th style={{ padding: "14px", textAlign: "left" }}>Details</th>
                                            <th style={{ padding: "14px", textAlign: "left" }}>Timestamp</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {activityLogs.length === 0 ? (
                                            <tr>
                                                <td colSpan={5} style={{ padding: "20px", textAlign: "center", color: "#888" }}>
                                                    No activity logs found
                                                </td>
                                            </tr>
                                        ) : (
                                            activityLogs.map(log => (
                                                <tr key={log.log_id} style={{ borderTop: "1px solid #eee" }}>
                                                    <td style={{ padding: "14px" }}>
                                                        <div>{log.admin_name}</div>
                                                        <div style={{ fontSize: "0.8rem", color: "#888" }}>{log.admin_email}</div>
                                                    </td>
                                                    <td style={{ padding: "14px" }}>
                                                        <span style={{
                                                            padding: "4px 10px",
                                                            borderRadius: "12px",
                                                            fontSize: "0.8rem",
                                                            fontWeight: "500",
                                                            background: log.action_type.includes("user_") ? "#e3f2fd" :
                                                                       log.action_type.includes("create") ? "#e8f5e9" :
                                                                       log.action_type.includes("delete") ? "#ffebee" :
                                                                       log.action_type.includes("update") ? "#fff3e0" : "#f3e5f5",
                                                            color: log.action_type.includes("user_") ? "#1565c0" :
                                                                   log.action_type.includes("create") ? "#2e7d32" :
                                                                   log.action_type.includes("delete") ? "#c62828" :
                                                                   log.action_type.includes("update") ? "#ef6c00" : "#7b1fa2"
                                                        }}>
                                                            {log.action_type.replace(/_/g, " ").toUpperCase()}
                                                        </span>
                                                    </td>
                                                    <td style={{ padding: "14px", fontSize: "0.9rem" }}>
                                                        <span style={{ color: "#666" }}>{log.target_type}</span>
                                                        {log.target_id && <span> #{log.target_id}</span>}
                                                    </td>
                                                    <td style={{ padding: "14px", maxWidth: "300px", fontSize: "0.85rem" }}>
                                                        {log.details || "-"}
                                                    </td>
                                                    <td style={{ padding: "14px", fontSize: "0.85rem" }}>
                                                        {new Date(log.created_at).toLocaleString()}
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
