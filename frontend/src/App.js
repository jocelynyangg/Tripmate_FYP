import { BrowserRouter as Router, Routes, Route, useLocation } from "react-router-dom";
import "./App.css";
import "./styles/overwrite.css";
import "./styles/mediaCarousel.css";

import "bootstrap/dist/css/bootstrap.min.css";

import Home from "./pages/index";
import Login from "./pages/login";
import Register from "./pages/register";
import UserHome from "./pages/home";
import PlanTrip from "./pages/trip/plan";
import CreateTrip from "./pages/trip/create";
import UserProfile from "./pages/user/profile";
import ForgotPassword from "./pages/forgot-password";
import TravelGuide from "./pages/trip/guide";
import ProjectDocument from "./pages/project/document";
import UserSetting from "./pages/user/setting";
import AgencyDashboard from "./pages/agency/AgencyDashboard";
import AgencyTPPage from "./pages/agency/AgencyTPPage";
import PackageViewPage from "./pages/PackageViewPage.js";
import PublicPackagesPage from "./pages/user/PublicPackagesPage";
import EnquiryPage from "./pages//user/enquirypage";
import AgencyEnquiriesPage from "./pages/agency/AgencyEnquiriesPage";
import EnquiryDetailPage from "./pages/agency/EnquiryDetailPage";
import Feed from "./pages/feed";
import Admin from "./pages/admin";
import TripMemories from "./pages/trip/TripMemories";
import Plan from "./pages/trip/plan";

import axios from "axios";
import Navbar from "./components/navbar";
import { useMemo } from "react";
import CreatePost from "./components/feed/create-post";
import CreatePostDetails from "./components/feed/create-post-details";
import ViewTrip from "./pages/trip/view";
import Verification from "./pages/auth/verification";
import VerificationStatus from "./pages/auth/verification-status";
import GenerateAffiliate from "./pages/affiliate/generate";
import AffiliateDashboard from "./pages/affiliate/agency-dashboard.js";
import UserAffiliateDashboard from "./pages/affiliate/user-dashboard.js";
import AffiliateLinks from "./pages/affiliate/affiliate-links";
import AffiliatePayments from "./pages/affiliate/affiliate-payment.js";
import AffiliateBookings from "./pages/affiliate/affiliate-bookings.js";

axios.defaults.baseURL = process.env.REACT_APP_API_URL;
axios.defaults.withCredentials = true;

function AppContent() {
    const location = useLocation();
    const pathname = location.pathname;

    // const user = JSON.parse(sessionStorage.getItem("user"));

    const excludeNavbar = useMemo(() => ["/trip/plan","/trip/view", "/admin"], []);

    const hideNavbar = excludeNavbar.some(route =>
        pathname.startsWith(route)
    );

    return (
        <>
            {!hideNavbar && <Navbar />}
            <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/home" element={<UserHome />} />
                <Route path="/trip/plan/:id" element={<PlanTrip />} />
                <Route path="/trip/public/view/:id" element={<ViewTrip />} />
                <Route path="/trip/create" element={<CreateTrip />} />
                <Route path="/trip/guide" element={<TravelGuide />} />
                <Route path="/public/u/:profile_u_id" element={<UserProfile />} />
                <Route path="/u/:profile_u_id" element={<UserProfile />} />
                <Route path="/setting" element={<UserSetting />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/project/document" element={<ProjectDocument />} />
                <Route path="/agency/packages" element={<AgencyTPPage />} />
                <Route path="/agency/dashboard" element={<AgencyDashboard />} />
                <Route path="/travelpackage" element={<PublicPackagesPage />} />
                <Route path="/travelpackage/:type/:value" element={<PublicPackagesPage />} />
                <Route path="/packages/:id" element={<PackageViewPage />}/>
                <Route path="/:unique_id" element={<PackageViewPage />} />
                <Route path="/enquiry" element={<EnquiryPage />} />
                <Route path="/agency/enquiries" element={<AgencyEnquiriesPage />} />
                <Route path="/agency/enquiries/:id" element={<EnquiryDetailPage />} />
                <Route path="/feed" element={<Feed />}>
                    <Route path="create" element={<CreatePost />} />
                    <Route path="create/details" element={<CreatePostDetails />} />
                </Route>
                <Route path="/verification/:token" element={<Verification />} />
                <Route path="/verification-status/:status/:msg" element={<VerificationStatus />} />
                <Route path="/affiliate/generate" element={<GenerateAffiliate />} />
                <Route path="/affiliate/generate/:package_id" element={<GenerateAffiliate />} />
                <Route path="/affiliate/dashboard" element={<AffiliateDashboard />} />
                <Route path="/affiliate/u/dashboard" element={<UserAffiliateDashboard />} />
                <Route path="/affiliate/links" element={<AffiliateLinks />} />
                <Route path="/affiliate/payments-history" element={<AffiliatePayments />} />
                <Route path="/affiliate/bookings" element={<AffiliateBookings />} />
                <Route path="/admin" element={<Admin />} />
                <Route path="/trip/memories/:id" element={<TripMemories />} />
                <Route path="/trip/view/:id" element={<Plan />} />
            </Routes>
        </>
    )
}

function App() {
    return (
        <Router>
            <AppContent />
        </Router>
    );
}

export default App;

