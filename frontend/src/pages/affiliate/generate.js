import { Autocomplete, Avatar, Box, Checkbox, FormControl, FormControlLabel, FormHelperText, InputAdornment, TextField, Tooltip } from "@mui/material";
import axios from "axios";
import { useEffect, useState } from "react";
import { getCloudinaryImageList, getCurrentUser } from "../../common/utils";
import { MdArrowBack, MdFileCopy, MdInfo, MdLink, MdMail } from "react-icons/md";
import Snackbar from "../../components/snackbar";
import CustomDialog from "../../components/custom-dialog";
import AffiliateTerms from "./affiliate-terms";
import { useNavigate, useParams } from "react-router-dom";
import DraftEmail from "../../components/affiliate/draft-email";
import("../../styles/affiliate.css");

export default function GenerateAffiliate() {
    const { package_id } = useParams();
    const navigate = useNavigate();
    const [currentUser, setCurrentUser] = useState({});
    const [travelPackages, setTravelPackages] = useState([]);
    const [affiliateLink, setAffiliateLink] = useState(null);
    const [users, setUsers] = useState([]);
    const [selectedPackage, setSelectedPackage] = useState(null);
    const [selectedPartner, setSelectedPartner] = useState(null);
    const [snackbar, setSnackbar] = useState({ open: false });
    const [formData, setFormData] = useState({
        package_id: package_id, package_name: '', partner_id: 0, commission_rate: null, terms_accepted: false
    });
    const [calcForm, setCalcForm] = useState({ value: null, rate: null, total_earned: (0).toFixed(2), commission_earned: null, tripmate_earned: null })
    const [email, setEmail] = useState({
        from: '',
        to: '',
        cc: '',
        subject: '',
        message: ''
    })
    const [errors, setErrors] = useState({});
    const [calcErrors, setCalcErrors] = useState({});
    const [openLink, setOpenLink] = useState(false);
    const [openEmail, setOpenEmail] = useState(false);
    const [openCalc, setOpenCalc] = useState(false);
    const [openTerms, setOpenTerms] = useState(false);

    const handleCloseSnackbar = () => {
        setSnackbar(prev => ({ ...prev, open: false }));
    };

    const fetchUser = async () => {
        const data = await getCurrentUser();
        setCurrentUser(data);
    }

    const getUserPackages = () => {
        axios.get("/packages/listed")
            .then((res) => {
                if (res.data) {
                    setTravelPackages(res.data);
                }
            }).catch((err) => {
                console.error(err.response.data.msg)
            })
    }

    const getAllUsers = () => {
        axios.get("/api/users/user")
            .then(async (res) => {
                if (res.data.success) {
                    const data = res.data.data;
                    const users = await getCloudinaryImageList(data);
                    setUsers(users);
                }
            }).catch((err) => {
                console.error(err.response.data.msg)
            })
    }

    const handleChangePackage = (value) => {
        setSelectedPackage(value);
        setFormData((prev) => ({
            ...prev,
            package_id: value?.id ?? 0,
            package_name: value?.name
        }))
        setErrors(prev => ({
            ...prev,
            package_id: "",
            package_name: "",
        }));
        calculateFee(formData.commission_rate, value?.price);
    }

    const handleChangeUser = (value) => {
        setSelectedPartner(value);
        setFormData((prev) => ({
            ...prev,
            partner_id: value?.id ?? 0,
        }))
        setErrors(prev => ({
            ...prev,
            partner_id: "",
        }));
    }

    const handleChangeRate = (e) => {
        const rate = e.target.value;
        setFormData((prev) => ({
            ...prev,
            commission_rate: Number(rate) ?? 0,
        }))

        setErrors(prev => ({
            ...prev,
            commission_rate: null,
        }));
    }

    const resetForm = () => {
        setSelectedPackage(null);
        setSelectedPartner(null);
        setFormData({
            package_id: 0,
            package_name: '',
            partner_id: 0,
            commission_rate: '',
            terms_accepted: false
        });
        setErrors({});
    };

    const handleChangeCalcForm = (e) => {
        let rate;
        let price;
        const { name, value } = e.target;
        setCalcForm((prev) => ({
            ...prev,
            [name]: value
        }));
        setCalcErrors(prev => ({
            ...prev,
            [name]: '',
        }));
        if (name === "value") {
            if (value !== '' && value <= 0) {
                setCalcErrors((prev) => ({
                    ...prev,
                    value: "Booking value must be more than 0."
                }))
            } else {
                price = value ?? 0;
            }
        } else {
            if (value !== '' && value < 5) {
                setCalcErrors((prev) => ({
                    ...prev,
                    rate: "Commission rate must be at least 5%."
                }))
            } else {
                rate = value ?? 0;
            }
        }

        calculateFee(rate, price)
    }

    const calculateFee = (rate, value) => {
        const price = calcForm.value ?? value ?? 0;
        const commission = price * (rate / 100);
        const commission_earned = commission * 0.7;
        const tripmate_earned = commission * 0.3;

        setCalcForm((prev) => ({
            ...prev,
            total_earned: commission.toFixed(2) ?? 0,
            commission_earned: commission_earned.toFixed(2) ?? 0,
            tripmate_earned: tripmate_earned.toFixed(2) ?? 0
        }))
    }

    useEffect(() => {
        fetchUser();
        getUserPackages();
        getAllUsers();
    }, [selectedPackage, formData]);

    const getPackage = (id) => {
        axios.get(`/packages/${id}`).then((res) => {
            handleChangePackage(res.data)
        });
    }

    useEffect(() => {
        if (package_id) {
            getPackage(package_id);
        }
    }, [package_id]);

    const copy = async () => {
        await navigator.clipboard.writeText(affiliateLink);
        setSnackbar({ open: true, severity: "success", message: "Link copied!", autoHideDuration: 1500 })
    }

    const generateAffiliateLink = () => {
        const newErrors = {};
        Object.keys(formData).forEach((key) => {
            const value = formData[key];
            if (value === null || value === "" || value === 0) {
                newErrors[key] = "This field is required.";
            } else if (key === "commission_rate") {
                if (value < 5) {
                    newErrors[key] = "Commission rate must be at least 5%.";
                }
            } else if (key === "terms_accepted" && value === false) {
                newErrors[key] = "You must read and agree the terms and conditions first.";
            }
        });

        setErrors(newErrors);
        if (Object.keys(newErrors).length > 0) return;

        axios.post("/api/affiliate/create", { formData })
            .then((res) => {
                if (res.data.success) {
                    setAffiliateLink(res.data.link);
                    setSnackbar({ open: true, severity: "success", message: res.data.msg, autoHideDuration: 5000 });
                    setOpenLink(true);
                }
            }).catch((err) => {
                setSnackbar({ open: true, severity: "error", message: err.response.data.msg })
            })
    }

    const handleOpenEmail = () => {
        setOpenEmail(true);
        const message =
            `Dear ${selectedPartner.name},
    
We’re excited to let you know that your affiliate link for the travel package ${formData.package_name} has been successfully generated!

You can start sharing your unique link right away to earn commissions on every successful booking:
${affiliateLink}

Commission Details: 
- Commission Rate: ${formData.commission_rate}% 
- Your Earnings: 70% of Total Commission.

Each time a customer books through your link, your commission will be automatically tracked and credited to your account.

If you have any questions or need promotional materials, feel free to reach out to us anytime.

We look forward to partnering with you and helping you earn more through your content!

Best regards,
Tripmate Team
📧 ${process.env.REACT_APP_EMAIL}
🌐 ${process.env.REACT_APP_URL}`;
        setEmail((prev) => ({
            ...prev,
            from: `${currentUser.name} via Tripmate <${process.env.REACT_APP_EMAIL}>`,
            to: selectedPartner.email,
            cc: currentUser.email,
            subject: `Your Affiliate Link for ${formData.package_name} Is Ready!`,
            message
        }));
    }

    const handleCloseLink = () => {
        setOpenLink(false);
        resetForm();
    }

    const handleOpenTerms = () => {
        setOpenTerms(true);
    }

    const termsAccepted = () => {
        setFormData((prev) => ({
            ...prev,
            terms_accepted: true
        }))
        setErrors((prev) => ({
            ...prev,
            terms_accepted: ""
        }))
        setOpenTerms(false);
    }

    const handleEmailSuccess = (data) => {
        setOpenEmail(false);
        setSnackbar(data);
    }
    const handleEmailError = (data) => {
        setSnackbar(data);
    }

    return (
        <div>
            <Snackbar
                open={snackbar.open}
                message={snackbar.message}
                severity={snackbar.severity}
                onClose={handleCloseSnackbar}
                autoHideDuration={snackbar.autoHideDuration}
            />
            <CustomDialog
                maxWidth="md"
                open={openLink}
                onClose={handleCloseLink}
                closeIcon={true}
            >
                <div className="share-link">
                    <h2>Link Generated!</h2>
                    <div className="share-form">
                        <TextField
                            className="text-field"
                            label="Affiliate Link"
                            value={affiliateLink}
                            readonly
                            slotProps={{
                                input: {
                                    startAdornment:
                                        <InputAdornment position="start">
                                            <MdLink />
                                        </InputAdornment>,
                                    readOnly: true
                                },
                            }}
                        />
                        <div className="share">
                            <label>Share or Copy Link</label>
                            <div className="buttons">
                                <Tooltip title="Share link via email." placement="top">
                                    <div className="button" onClick={() => handleOpenEmail()}>
                                        <MdMail />
                                    </div>
                                </Tooltip>
                                <Tooltip title="Copy Link." placement="top">
                                    <div className="button copy" onClick={copy}>
                                        <MdFileCopy />
                                    </div>
                                </Tooltip>
                            </div>
                        </div>
                    </div>
                </div>
            </CustomDialog>
            <CustomDialog
                maxWidth="md"
                open={openEmail}
                onClose={() => setOpenEmail(false)}
                closeIcon={true}
            >
                <DraftEmail email={email} setEmail={setEmail} onSuccess={handleEmailSuccess} onError={handleEmailError} />
                {/* <div className="draft-email">
                    <h2>Draft Email</h2>
                    <div className="email-form">
                        <TextField
                            fullWidth
                            className="text-field"
                            label="From"
                            value={email.from}
                            slotProps={{
                                input: { readOnly: true },
                                inputLabel: { shrink: true }
                            }}
                        />
                        <TextField
                            className="text-field"
                            label="To"
                            name="to"
                            onChange={handleChangeEmail}
                            value={email.to}
                            slotProps={{
                                inputLabel: { shrink: true }
                            }}
                        />
                        <TextField
                            className="text-field"
                            label="Cc"
                            name="cc"
                            onChange={handleChangeEmail}
                            value={email.cc}
                            slotProps={{
                                inputLabel: { shrink: true }
                            }}
                        />
                        <TextField
                            className="text-field"
                            label="Subject"
                            name="subject"
                            onChange={handleChangeEmail}
                            value={email.subject}
                            slotProps={{
                                inputLabel: { shrink: true }
                            }}
                        />
                        <TextField
                            className="text-field"
                            multiline
                            rows={8}
                            label="Message"
                            name="message"
                            onChange={handleChangeEmail}
                            value={email.message}
                            slotProps={{
                                inputLabel: { shrink: true }
                            }}
                        />
                        <button className="primary-button" onClick={sendEmail} disabled={submitDisabled}>
                            Send Email
                            <MdSend />
                        </button>
                    </div>
                </div> */}
            </CustomDialog>
            <CustomDialog
                maxWidth="md"
                open={openCalc}
                onClose={() => setOpenCalc(false)}
                closeIcon={true}
            >
                <div className="calculate-com">
                    <h2>Commission Calculator</h2>
                    <div className="calc-form">
                        <TextField
                            label="Booking Value"
                            type="number"
                            value={calcForm.value}
                            error={!!calcErrors.value}
                            helperText={calcErrors.value ?? ''}
                            name="value"
                            required
                            placeholder="0.00"
                            className="text-field"
                            onChange={handleChangeCalcForm}
                            slotProps={{
                                input: {
                                    startAdornment: <InputAdornment position="start">$</InputAdornment>,
                                },
                            }}
                        />
                        <TextField
                            label="Commission Rate (at least 5%)"
                            value={calcForm.rate}
                            error={!!calcErrors.rate}
                            helperText={calcErrors.rate || ''}
                            name="rate"
                            type="number"
                            required
                            placeholder="0"
                            className="text-field"
                            onChange={handleChangeCalcForm}
                            slotProps={{
                                input: {
                                    endAdornment: <InputAdornment position="start">%</InputAdornment>
                                },
                                inputLabel: { shrink: true }
                            }}
                        />

                        <TextField
                            label="Estimated Creator Earn (70%)"
                            value={isNaN(calcForm.commission_earned) ? 0 : calcForm.commission_earned}
                            name="commission_earned"
                            placeholder="0.00"
                            className="text-field"
                            slotProps={{
                                input: {
                                    startAdornment: <InputAdornment position="start">$</InputAdornment>,
                                    readOnly: true
                                },
                            }}
                        />
                        <TextField
                            label="Estimated Tripmate Earn (30%)"
                            value={isNaN(calcForm.tripmate_earned) ? 0 : calcForm.tripmate_earned}
                            name="tripmate_earned"
                            placeholder="0.00"
                            className="text-field"
                            slotProps={{
                                input: {
                                    startAdornment: <InputAdornment position="start">$</InputAdornment>,
                                    readOnly: true
                                },
                            }}
                        />
                        <div className="total-cost">
                            <span>Total Payable:</span>
                            <p>${isNaN(calcForm.total_earned) ? 0 : calcForm.total_earned}</p>
                        </div>
                    </div>
                </div>
            </CustomDialog>
            <CustomDialog
                maxWidth="md"
                open={openTerms}
                onClose={() => setOpenTerms(false)}
                closeIcon={true}
            >
                <div className="terms">
                    <AffiliateTerms agencyName={currentUser?.name} onSuccess={termsAccepted} />
                </div>
            </CustomDialog>
            <div className="affiliate">
                {!package_id ? (
                    <p className="back-link" onClick={() => navigate('/affiliate/dashboard')}>
                        <MdArrowBack className="me-2" />
                        Back to Dashboard
                    </p>
                ) : (
                    <p className="back-link" onClick={() => navigate(`/packages/${package_id}`)}>
                        <MdArrowBack className="me-2" />
                        Back to Travel Package
                    </p>
                )}
                <h3>Affiliate Link Generator</h3>
                <div className="form">
                    <div className="header">
                        <h4>Link Information</h4>
                    </div>
                    <div>
                        <Autocomplete
                            value={selectedPackage || null}
                            name="package_id"
                            required
                            className="text-field"
                            options={travelPackages}
                            getOptionLabel={(option) => option.name}
                            onChange={(e, value) => handleChangePackage(value)}
                            renderOption={(props, option) => {
                                const { key, ...optionProps } = props;
                                return (
                                    <Box
                                        key={option?.id}
                                        component="li"
                                        sx={{
                                            '& > img': { mr: 2, flexShrink: 0, width: "130px", height: "100px", objectFit: "cover" },
                                            '& .options': { ml: 1, fontWeight: "normal" },
                                            '& .name': { fontWeight: "bold" }
                                        }}
                                        {...optionProps}
                                    >
                                        <img src={option?.cover_url} alt={option.name} />
                                        <span className="options">
                                            <span className="name">{option?.name}</span><br />
                                            {option?.destination} ({option?.days} days {option?.nights} nights) <br />
                                            {option.price > 0  ? `$${option.price}`: option.pricing_note}
                                        </span>
                                    </Box>
                                );
                            }}
                            renderInput={(params) =>
                                <TextField
                                    {...params}
                                    error={!!errors.package_id}
                                    helperText={errors.package_id}
                                    label="Select Travel Package"
                                    slotProps={{ inputLabel: { shrink: true } }}
                                />
                            }
                        />
                        {selectedPackage && (
                            <div className="selected-item">
                                <img className="package-image" alt={selectedPackage.name} src={selectedPackage?.cover_url} />
                                <div>
                                    <b>Package Details:</b>
                                    <p>{selectedPackage.name}</p>
                                    <p>{selectedPackage.destination} ({selectedPackage.days} days {selectedPackage.nights} nights)</p>
                                    <p>{selectedPackage.price > 0  ? `$${selectedPackage.price}`: selectedPackage.pricing_note}</p>
                                </div>
                            </div>
                        )}
                    </div>
                    <div>
                        <Autocomplete
                            value={selectedPartner || null}
                            name="partner_id"
                            required
                            className="text-field"
                            options={users}
                            getOptionLabel={(option) => option.name}
                            onChange={(e, value) => handleChangeUser(value)}
                            filterOptions={(options, { inputValue }) => {
                                const search = inputValue.toLowerCase();

                                return options.filter((option) =>
                                    option.name.toLowerCase().includes(search) ||
                                    option.username.toLowerCase().includes(search) ||
                                    option.email.toLowerCase().includes(search)
                                );
                            }}
                            renderOption={(props, option) => {
                                const { key, ...optionProps } = props;
                                return (
                                    <Box
                                        key={option.id}
                                        component="li"
                                        sx={{
                                            '& > img': { mr: 2, flexShrink: 0 },
                                            '& .options': { ml: 2, fontWeight: "normal" },
                                            '& .name': { fontWeight: "bold" },
                                            '& .avatar': { width: "50px", height: "50px" }
                                        }}
                                        {...optionProps}
                                    >
                                        <Avatar className="avatar" src={option.profile_photo} />
                                        <span className="options">
                                            <span className="name">{option.name}</span><br />
                                            @{option.username} <br />
                                            {option.email}
                                        </span>
                                    </Box>
                                );
                            }}
                            renderInput={(params) =>
                                <TextField
                                    {...params}
                                    error={!!errors.partner_id}
                                    helperText={errors.partner_id}
                                    label="Select Creator User Account"
                                    slotProps={{ inputLabel: { shrink: true } }}
                                />
                            }

                        />
                        {formData?.partner_id > 0 && (
                            <div className="selected-item">
                                <Avatar className="avatar" src={selectedPartner.profile_photo} />
                                <div>
                                    <b>Creator Details:</b>
                                    <p>{selectedPartner.name}</p>
                                    <i>@{selectedPartner.username}</i>
                                    <p>{selectedPartner.email}</p>
                                </div>
                            </div>
                        )}
                    </div>

                    <p className="model">
                        Model: Cost per Action (CPA)
                        <Tooltip title="Partner earns a fee when booking confirmed from this link for the select travel package." placement="right">
                            <MdInfo />
                        </Tooltip>
                    </p>
                    <TextField
                        label="Commission Rate (at least 5%)"
                        value={formData.commission_rate}
                        error={!!errors.commission_rate}
                        helperText={errors.commission_rate}
                        name="commission_rate"
                        type="number"
                        required
                        placeholder="0"
                        className="text-field"
                        onChange={(e) => handleChangeRate(e)}
                        slotProps={{
                            input: {
                                endAdornment: <InputAdornment position="start">%</InputAdornment>
                            },
                            inputLabel: { shrink: true }
                        }}
                    />

                    <div>
                        <p className="model mb-1">
                            Commission Settings
                        </p>
                        <p>Creator Earns: 70% </p>
                        <p>Tripmate Earns: 30%</p>
                        <p className="link" onClick={() => setOpenCalc(true)}>
                            Calculate Commission
                        </p>
                    </div>


                    <div className="text-start">
                        <FormControl required error={!!errors.terms_accepted}>
                            <FormControlLabel
                                control={
                                    <Checkbox
                                        readOnly
                                        onChange={handleOpenTerms}
                                        checked={formData.terms_accepted}
                                    />
                                }
                                label="I agree that I have read and accepted the terms and conditions."
                            />
                            <FormHelperText sx={{ color: "red" }}>{errors.terms_accepted}</FormHelperText>
                        </FormControl>

                    </div>

                    <button className="primary-button" onClick={generateAffiliateLink}>Generate Link</button>
                </div>

            </div>
        </div>
    )
}