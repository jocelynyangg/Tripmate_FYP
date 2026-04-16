const express = require('express');
const router = express.Router();
const nodemailer = require('nodemailer');


// 1. Setup Email Transporter
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER, 
        pass: process.env.APP_PW  
    }
});

// 2. The Invite Route (Note: URL is just '/' because the prefix is added in server.js)
router.post('/', async (req, res) => {
    const { emailList, tripId, tripName, inviterName, mode } = req.body;

    const baseUrl = process.env.AZURE_APP_DOMAIN || 'http://localhost:3000';

    const path = mode === 'edit' ? 'plan' : 'view';
    const inviteLink = `${baseUrl}/trip/${path}/${tripId}`;

    const mailOptions = {
        from: process.env.EMAIL_USER,
        to: emailList.join(', '),
        subject: `${inviterName} invited you to join the trip: ${tripName}`,
        html: `
            <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
                <h2 style="color: #46CDCF;">You're invited!</h2>
                <p><strong>${inviterName}</strong> has invited you to collaborate on their trip plan: <strong>${tripName}</strong>.</p>
                <p>Click the button below to view the itinerary and start planning together.</p>
                <div style="text-align: center; margin: 30px 0;">
                    <a href="${inviteLink}" style="background-color: #46CDCF; color: white; padding: 12px 25px; text-decoration: none; border-radius: 5px; font-weight: bold;">View Trip</a>
                </div>
                <p style="font-size: 12px; color: #888;">Note: You will need to log in or create an account to access the trip.</p>
            </div>
        `
    };

    try {
        await transporter.sendMail(mailOptions);
        res.json({ success: true, msg: "Invitation sent!" });
    } catch (error) {
        console.error("Mail Error:", error);
        res.status(500).json({ success: false, msg: "Failed to send email" });
    }
});

module.exports = router; // MUST EXPORT THIS