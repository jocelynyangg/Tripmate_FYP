import { Autocomplete, TextField } from "@mui/material";
import { useNavigate,useSearchParams } from "react-router-dom";
import { useEffect, useState } from "react";
import axios from "axios";
import Snackbar from "../../components/snackbar";
import Footer from "../../components/footer";
import { DatePicker } from "antd";
import { capitalize } from "../../common/utils";

export default function CreateTrip() {
    const navigate = useNavigate();
    const [countries, setCountries] = useState(["Singapore", "Malaysia"]);
    const [country, setCountry] = useState("");
    const [snackbar, setSnackbar] = useState({ open: false });
    const [tripDates, setTripDates] = useState(null);
    const [searchParams] = useSearchParams();
    const enquiryId = searchParams.get("enquiry");
    const packageId = searchParams.get("package");
    // const [headerImage, setHeaderImage] = useState("/images/others.jpg");

    const handleCloseSnackbar = () => {
        setSnackbar(prev => ({ ...prev, open: false }));
    };
/*
    const planTrip = async () => {
        if (country !== "") {
            var start_date = null;
            var end_date = null;
            if (tripDates) {
                [start_date, end_date] = tripDates;
            }
            const imagePath  = `/images/${removeSpaces(country.toLowerCase())}.jpg`;

            const finalImage = await new Promise((resolve) => {
                const img = new Image();
                img.onload = () => resolve(imagePath);
                img.onerror = () => resolve("/images/others.jpg");
                img.src = imagePath;
            });

            const trip = {
                destination: country,
                title: `Trip to ${country}`,
                notes: null,
                start_date: start_date?.format('YYYY-MM-DD') || null,
                end_date: end_date?.format('YYYY-MM-DD') || null,
                is_template: 0,
                image: finalImage
            };

            axios.post("/api/trip/create", { trip })
                .then(async (res) => {
                    if (res.data.success) {
                        const tripId = res.data.data;
                        navigate(`/trip/plan/${tripId}`)
                    }
                }).catch((err) => {
                    setSnackbar({ open: true, severity: "error", message: err.response.data.msg })
                })
        } else {
            alert("Please select a country for planning.");
        }
    }
*/

    const planTrip = () => {
    if (!country) {
        alert("Please select a country for planning.");
        return;
    }

    const [start_date, end_date] = tripDates || [];

    const trip = {
        destination: country,
        title: `Trip to ${country}`,
        notes: null,
        start_date: start_date ? start_date.format("YYYY-MM-DD") : null,
        end_date: end_date ? end_date.format("YYYY-MM-DD") : null,
        is_template: 0
    };

    // 🔹 SAME endpoint, just extra data if exists
    axios.post("/api/trip/create", {
        trip,
        enquiry_id: enquiryId || null,
        package_id: packageId || null
    })
    .then((res) => {
        if (res.data.success) {
        const tripId = res.data.data;
        navigate(`/trip/plan/${tripId}`);
        }
    })
    .catch((err) => {
        setSnackbar({
        open: true,
        severity: "error",
        message: err.response?.data?.msg || "Failed to create trip"
        });
    });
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

    useEffect(() => {
        getCountries();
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
            <div className="search create">
                <h1>Plan a new Trip</h1>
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
                <button className="primary-button" onClick={planTrip}> Plan Trip</button>
            </div>
            <Footer />
        </div>
    )
}