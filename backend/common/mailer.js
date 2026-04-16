const nodemailer = require("nodemailer");
require('dotenv').config();

const transporter = nodemailer.createTransport({
    service: 'Gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.APP_PW
    }
})

transporter.verify(async (error, success) => {
    if (error) {
        console.error("Email transporter error:", error);
    } else {
        console.log("Email transporter ready!");
    }
});

exports.sendEmail = async function sendEmail({ from = `"Tripmate" <${process.env.EMAIL_USER}>`, to, cc = '', subject, html, text }) {
    try {
        const info = await transporter.sendMail({
            from,
            to,
            cc,
            subject,
            text: text || html.replace(/<[^>]*>?/gm, ""), // fallback to plain text
            html
        });
        console.log("Email sent:", info.messageId);
        return info;
    } catch (error) {
        console.error("Error sending email:", error);
        throw error;
    }
}