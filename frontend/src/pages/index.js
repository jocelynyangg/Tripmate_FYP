import { Autocomplete, ImageList, ImageListItem, ImageListItemBar, TextField, useMediaQuery } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import Footer from "../components/footer";
import axios from "axios";
import { capitalize } from "../common/utils";
import { DatePicker } from "antd";
import { MdLock } from "react-icons/md";
import Snackbar from "../components/snackbar";
import CustomDialog from "../components/custom-dialog";
import LoginModal from "../components/login-modal";
import ChatBubble from "../components/chat-bubble";
import { useTheme } from '@mui/material/styles';

export default function Home() {
    const navigate = useNavigate();
    const [countries, setCountries] = useState(["Singapore", "Malaysia"]);
    const [country, setCountry] = useState("");
    const [tripDates, setTripDates] = useState(null);
    const [snackbar, setSnackbar] = useState({ open: false });
    const [openLogin, setOpenLogin] = useState(false);
    const [exploreCountries, setExploreCountries] = useState([]);
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [currentUserId, setCurrentUserId] = useState(null);
    const theme = useTheme();
    
        const isXs = useMediaQuery(theme.breakpoints.down('sm'));
        const isSm = useMediaQuery(theme.breakpoints.between('sm', 'md'));
        const isMdUp = useMediaQuery(theme.breakpoints.up('md'));
    
        let cols = 3; // default desktop
    
        if (isXs) cols = 1;
        else if (isSm) cols = 2;
        else if (isMdUp) cols = 3;

    const handleCloseSnackbar = () => {
        setSnackbar(prev => ({ ...prev, open: false }));
    };

    const planTrip = async () => {
        setOpenLogin(false);
        const authenticated = await sessionStorage.getItem("authenticated");
        if (!authenticated) {
            setOpenLogin(true);
        }

        else if (country !== "" && authenticated) {
            var start_date = null;
            var end_date = null;
            if (tripDates) {
                [start_date, end_date] = tripDates;
            }
            const trip = { destination: country, title: `Trip to ${country}`, notes: null, start_date: start_date?.format('YYYY-MM-DD') || null, end_date: end_date?.format('YYYY-MM-DD') || null, is_template: 0 };

            axios.post("/api/trip/create", { trip })
                .then(async (res) => {
                    if (res.data.success) {
                        const tripId = res.data.data;
                        navigate(`/trip/plan/${tripId}`)
                    } else {

                    }
                }).catch((err) => {
                    setSnackbar({ open: true, severity: "error", message: err.response.data.msg })
                })
        } else {
            alert("Please select a country for planning.");
        }
    };

    const getCountries = () => {
        axios.get('/api/trip/get/all-countries')
            .then(async (res) => {
                if (res.data.success) {
                    var data = res.data.data;

                    // data = await getImageList(data, "image");
                    setCountries(data);
                }
            })
    };

    const getExploreCountries = () => {
        axios.get('/api/images/all-explore-countries')
            .then(async (res) => {
                if (res.data.success) {
                    var data = res.data.data;

                    // data = await getImageList(data, "image");
                    setExploreCountries(data);
                }
            })
    }

    useEffect(() => {
        axios
            .get("/api/users/current", { withCredentials: true })
            .then((res) => {
                if (res.data.success) {
                    setIsAuthenticated(true);
                    setCurrentUserId(res.data.data.id);
                }
            })
            .catch(() => {
                setIsAuthenticated(false);
                setCurrentUserId(null);
            });

        getCountries();
        getExploreCountries();
    }, []);

    const handleDateChange = (dates) => {
        setTripDates(dates);
    };

    return (
        <div className="main">
            <Snackbar
                open={snackbar.open}
                message={snackbar.message}
                severity={snackbar.severity}
                onClose={handleCloseSnackbar}
                autoHideDuration={snackbar.autoHideDuration}
            />
            <CustomDialog
                maxWidth="xs"
                open={openLogin}
                onClose={() => setOpenLogin(false)}
                closeIcon={true}
            >
                <div className="login">
                    <LoginModal defaultMode="login" type="trip" onSuccess={planTrip} />
                </div>
            </CustomDialog>
            <section className="slogan">
                <h1>Say hello to TripMate, your friendly travel companion online!</h1>
                <p>Plan adventures, save moments & share travel stories with ease - all in one cosy space build for explorer like you.</p>
            </section>

            <section className="search">
                <Autocomplete
                    className="country-input"
                    freeSolo
                    value={country}
                    onChange={(event, newValue) => {
                        setCountry(capitalize(newValue ?? null));
                    }}
                    autoHighlight
                    options={countries.map((option) => capitalize(option.country_name))}
                    renderInput={(params) =>
                        <TextField
                            variant="outlined"
                            {...params}
                            label="Where to?"
                            value={country}
                            placeholder="e.g. Paris, Hawaii, Japan"
                        />
                    }
                />
                <div>
                    <div className="label">(Optional)</div>
                    <DatePicker.RangePicker
                        className="trip-date"
                        size="large"
                        value={tripDates}
                        onChange={(val) => handleDateChange(val)}
                        format="MMMM D"
                        prefix="Trip date"
                    />
                </div>

                <div className="setting">
                    <MdLock /> Private
                </div>
                <button className="primary-button" onClick={planTrip}>Plan Trip</button>
            </section>

            <section className="introduction">
                <video className="home-image" autoPlay loop muted>
                    <source src="https://res.cloudinary.com/dfhovizgn/video/upload/v1771056064/1_min_VIDEO_no_sound_uyhgdq.mp4" alt="1 minute advertising video" />
                </video>
                {/* <video loop autoPlay /> */}
                {/* <img className="home-image" src="/images/trip-plan.jpg" alt="Trip Planning" /> */}
                <p className="introduction-title">One place for your plans & path</p>
                <p>Stop switching between tools - see your itinerary and map side by side, just the way travel should be.</p>
            </section>

            <section className="features">
                <h4 className="section-title">One Platform. Every Adventure.</h4>
                <div className="row gx-6">
                    <div className="col-lg-4 col-md-6 col-12">
                        <div className="image-container">
                            <img className="feature-gif" src="images/collab.gif" alt="Collaboration" />
                        </div>
                        <p className="feature-title">Collaborate with your travel group in real time.</p>
                        <p className="feature-description">
                            Plan trips along with your friends and family with live syncing and collaborative editing.
                        </p>
                    </div>
                    <div className="col-lg-4 col-md-6 col-12">
                        <div className="image-container">
                            <img className="feature-gif" src="images/optimize.gif" alt="Smart Route" />
                        </div>
                        <p className="feature-title">Rearrange your stops for the best travel flow.</p>
                        <p className="feature-description">
                            One click to optimize your travel route for the fastest journey,
                            automatically find the most efficient path between your destinations.
                        </p>
                    </div>
                    <div className="col-lg-4 col-md-6 col-12">
                        <div className="image-container">
                            <img className="feature-gif" src="images/guide.gif" alt="Travel Guide" />
                        </div>
                        <p className="feature-title">Look for travel guides idea for your trip.</p>
                        <p className="feature-description">
                            Find a travel guide shared by other experienced travellers to plan your trip with fellow travellers review.
                        </p>
                    </div>
                    <div className="col-lg-4 col-md-6 col-12">
                        <div className="image-container">
                            <img className="feature-gif" src="images/media.gif" alt="Multimedia Association" />
                        </div>
                        <p className="feature-title">Upload association multimedia for your trip.</p>
                        <p className="feature-description">
                            Upload photos, videos or even audio recording in your trip plan destination during the trip.
                        </p>
                    </div>
                    <div className="col-lg-4 col-md-6 col-12">
                        <div className="image-container">
                            <img className="feature-gif" src="images/qna.gif" alt="Question and Answer System" />
                        </div>
                        <p className="feature-title">Ask an Question and we will Answer for you.</p>
                        <p className="feature-description">
                            Any enquiries about the destination points or the trip? Ask our AI assistance for help.
                        </p>
                    </div>
                    <div className="col-lg-4 col-md-6 col-12">
                        <div className="image-container">
                            <img className="feature-gif" src="images/timeline.gif" alt="Automated Slideshow" />
                        </div>
                        <p className="feature-title">Automated Trip Preview Slideshow or Timeline.</p>
                        <p className="feature-description">
                            Our system will automatically generates a slideshow or timeline from your
                            trip plan to provide better visibility of your trip with associated photos, videos, audio and notes.
                        </p>
                    </div>
                </div>
            </section>

            <section className="country-images">
                <h4 className="section-title">Explore hundreds of country to visit.</h4>
                <ImageList variant="masonry" cols={cols} gap={8}>
                    {exploreCountries.map((item) => (
                        <ImageListItem key={item.id} className="image-item">
                            <img
                                // srcSet={`${item.image_url}?w=248&fit=crop&auto=format&dpr=2 2x`}
                                src={`/images/${item.image_url}`}
                                alt={item.country_name}
                                className="country-image"
                                loading="lazy"
                            />
                            <ImageListItemBar
                                title={capitalize(item.country_name)}
                            />
                        </ImageListItem>
                    ))}
                </ImageList>
            </section>
            <Footer />

            {isAuthenticated && (
                <ChatBubble
                    tripId="home"
                    tripContext={{ destination: country || "your destination" }}
                    userId={currentUserId}
                />
            )}
        </div>
    )
}