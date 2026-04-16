const { nanoid } = require("nanoid");
const { createAffiliate, getAllAffiliates, getBookedAffiliates, getAffiliateMetrics, updateCommission, getPackage, getAffiliateById, createCommission, getAgencyCommission, getTopBookingPackage, getWithdrawalAmount, getCreatorEarning, getCreatorWithdrawal, createWithdrawal, getLastWithdrawal, getTransactions } = require("../models/affiliateModel");
const { getUserById } = require("../models/userModel");
const { sendEmail } = require("../common/mailer");

exports.fetchAllAffiliates = async function fetchAllAffiliates(req, res) {
    try {
        const { id } = req.user;

        if (!id) {
            return res.status(404).json({ success: false, msg: "User not found." });
        }

        const affiliates = await getAllAffiliates(id);

        return res.json({ success: true, data: affiliates });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}

exports.fetchRecentAffiliates = async function fetchRecentAffiliates(req, res) {
    try {
        const { id } = req.user;

        if (!id) {
            return res.status(404).json({ success: false, msg: "User not found." });
        }

        const affiliates = await getAllAffiliates(id);
        const recentAffiliates = affiliates
            .sort((a, b) => new Date(b.commission_created_at) - new Date(a.commission_created_at))
            .slice(0, 3);

        return res.json({ success: true, data: recentAffiliates });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}


exports.fetchTopBookingPackage = async function fetchTopBookingPackage(req, res) {
    try {
        const { id } = req.user;

        if (!id) {
            return res.status(404).json({ success: false, msg: "User not found." });
        }

        const affiliates = await getTopBookingPackage(id);

        return res.json({ success: true, data: affiliates });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}

exports.fetchAffiliateBookings = async function fetchAffiliateBookings(req, res) {
    try {
        const { id } = req.user;
        const { affiliate_id } = req.params;

        if (!id) {
            return res.status(404).json({ success: false, msg: "User not found." });
        }

        const affiliates = await getBookedAffiliates(id, affiliate_id);
        // const recentAffiliates = affiliates.slice(0, 3);

        return res.json({ success: true, data: affiliates });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}

exports.fetchAffiliateMetrics = async function fetchAffiliateMetrics(req, res) {
    try {
        const { id } = req.user;

        if (!id) {
            return res.status(404).json({ success: false, msg: "User not found." });
        }

        const metrics = await getAffiliateMetrics(id);

        return res.json({ success: true, data: metrics });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}

exports.create = async function create(req, res) {
    try {
        const { id } = req.user;
        const { formData } = req.body;
        var partner_username;

        if (!id) {
            return res.status(404).json({ success: false, msg: "Login to generate link." });
        }

        if (formData.partner_id !== '') {
            const user = await getUserById(formData.partner_id);
            partner_username = user.username;
        }
        const unique_id = nanoid(10);
        const referral = partner_username + unique_id;

        const result = await createAffiliate(id, referral, formData);
        const generatedLink = `${process.env.AZURE_APP_DOMAIN}/${referral}`;

        return res.json({ success: true, msg: "Link generated successfully.", data: result, link: generatedLink })
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}

exports.send = async function send(req, res) {
    try {
        const { email } = req.body;

        await sendEmail({
            from: email.from,
            to: email.to,
            cc: email.cc,
            subject: email.subject,
            text: email.message
        })

        return res.json({ success: true, msg: "Email sent successfully." })
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}

exports.fetchPackage = async function fetchPackage(req, res) {
    try {
        const { unique_id } = req.params;

        const result = await getPackage(unique_id);

        return res.json({ success: true, data: result, package_id: result?.package_id })
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}

exports.checkAffiliate = async function checkAffiliate(req, res) {
    try {
        const { affiliate_id, enquiry_id } = req.body;

        const result = await getAffiliateById(affiliate_id, enquiry_id);

        return res.json({ success: true, data: result })
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}

exports.fetchAgencyCommission = async function fetchAgencyCommission(req, res) {
    try {
        const { id } = req.user;

        const result = await getAgencyCommission(id);

        return res.json({ success: true, data: result })
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}

exports.fetchCreatorCommission = async function fetchCreatorCommission(req, res) {
    try {
        const { id } = req.user;

        const earnings = await getCreatorEarning(id);
        const withdrawn = await getCreatorWithdrawal(id);
        const last_withdrawal = await getLastWithdrawal(id);

        return res.json({ success: true, earnings: earnings?.amount_creator || 0, withdrawn_amt: withdrawn?.amount || 0, last_withdrawal })
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}

exports.fetchTransactions = async function fetchTransactions(req, res) {
    try {
        const { id } = req.user;

        const result = await getTransactions(id);

        return res.json({ success: true, data: result })
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}

exports.addWithdrawal = async function addWithdrawal(req, res) {
    try {
        const { id } = req.user;
        const { paymentDetails } = req.body;

        await createWithdrawal(id, paymentDetails);
        return res.json({ success: true, msg: `Commission withdrawn successfully.` })
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}

exports.createComm = async function createComm(req, res) {
    try {
        const now = new Date();
        const oneMonthLater = new Date(now);
        oneMonthLater.setMonth(oneMonthLater.getMonth() + 1);
        const { commission } = req.body;

        if (!commission.affiliate_id) {
            return res.status(404).json({ success: false, msg: "Affiliate id not found." });
        }

        await createCommission(commission);

        const creator = await getUserById(commission.partner_id);
        const commissionDetails = { ...creator, current_date: now, one_month_later: oneMonthLater };

        return res.json({ success: true, msg: `Commission credited successfully.`, data: commissionDetails })
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}

exports.updateComm = async function updateComm(req, res) {
    try {
        const { affiliate_id } = req.params;
        const { enquiry_ids } = req.body;

        if (!affiliate_id) {
            return res.status(400).json({ success: false, msg: "Affiliate not found." });
        }
        await updateCommission(affiliate_id, enquiry_ids);

        return res.json({ success: true, msg: "Payment successfully." });

    } catch (err) {
        console.error(err);
        return res.status(500).json({ success: false, msg: "Server error: " + err.message });
    }
}