const bcrypt = require("bcrypt");
const jwt = require('jsonwebtoken');
const { createUser, getUserByEmail, validatePassword } = require("../models/userModel");
const { generateUsername, checkEmailFormat } = require("../common/utils.js");
const { sendEmail } = require("../common/mailer.js");
const db = require("../config/db.js");

exports.register = async function register(req, res) {
    try {
        var { name, email, password, group } = req.body;

        const isValidEmail = await checkEmailFormat(email);
        if (!isValidEmail && (email ?? '') !== '') {
            return res.status(400).json({ success: false, msg: "Invalid email format." });
        }

        const username = await generateUsername(email);

        if ((name ?? '') === '') {
            return res.status(400).json({ success: false, msg: "Name is required." });
        } else if ((email ?? '') === '') {
            return res.status(400).json({ success: false, msg: "Email is required." });
        } else if ((password ?? '') === '') {
            return res.status(400).json({ success: false, msg: "Password is required." });
        } else {
            const findExisitingEmail = await getUserByEmail(email);

            if (findExisitingEmail) {
                return res.status(400).json({ success: false, msg: "Email already exists." });
            }

            const hashedPassword = await bcrypt.hash(password, 10);
            const result = await createUser(name, username, hashedPassword, email, group);

            const newUserId = result;

            const user = { id: newUserId, name: name, username: username, email: email };
            const token = jwt.sign(user, process.env.JWT_SECRET, { expiresIn: "1h" });

            const url = `${process.env.AZURE_APP_DOMAIN}/verification/${token}`;

            await sendEmail({
                to: email,
                subject: "Verify email for registration",
                html: `
                    <div 
                        style="font-family: -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Oxygen,
                        Ubuntu, Cantarell, Fira Sans, Droid Sans, Helvetica Neue, sans-serif,
                        Apple Color Emoji, Segoe UI Emoji, Segoe UI Symbol; 
                        width: fit-content;
                        max-width: 600px; 
                        margin: auto; 
                        padding: 50px; 
                        padding-top: 20px; 
                        text-align: center; 
                        color: black;"
                    >
                        <h2 style="text-align: left;">Verify your Tripmate account</h2>

                        <p style="text-align: left;">
                            Hi, <br /><br />
                            Thank you for signing up! Please verify your email address to activate your account.
                        </p>
                        <span
                            style="text-decoration: none; 
                            color: white;
                            background-color: #0F75C7;
                            border-radius: 5px;
                            border: none;
                            padding: 8px 50px !important;
                            height: fit-content;
                            font-size: 15px;
                            cursor: pointer;"
                        >
                            <a href="${url}" style="text-decoration: none; color: white;">Verify</a>
                        </span>
                        <p style="text-align: left;">
                            This email will expire in <strong>1 hour</strong>.
                            <br/>
                            If you did not sign up, you can safely ignore this email or get in touch with us right away.
                        </p>
                        <div>&copy; ${new Date().getFullYear()} Tripmate. All rights reserved.</div>
                    </div>
                `
            })

            const verification = `
                INSERT INTO verification_token (token, user_id, expiry)
                VALUES ($1, $2, NOW() + interval '1 hour')
            `
            const v_param = [token, newUserId];
            await db.query(verification, v_param);


            // const production = process.env.NODE_ENV === "production";
            // await res.cookie("tripmate_token", token, {
            //     httpOnly: true,
            //     secure: production,
            //     sameSite: production ? "none" : "lax"
            // })

            return res.json({ success: true, msg: "Registration successful.", data: user });
        }
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
};

exports.login = async function login(req, res) {
    try {
        const { email, password } = req.body;

        const isValidEmail = await checkEmailFormat(email);
        if (!isValidEmail && (email ?? '') !== '') {
            return res.status(400).json({ success: false, msg: "Invalid email format." });
        }

        if ((email ?? '') === '') {
            return res.status(400).json({ success: false, msg: "Email is required." });
        } else if ((password ?? '') === '') {
            return res.status(400).json({ success: false, msg: "Password is required." });
        } else {
            const findExisitingEmail = await getUserByEmail(email);

            if (!findExisitingEmail) {
                return res.status(400).json({ success: false, msg: "Email not found." });
            } else if (!Boolean(Number(findExisitingEmail.is_verified))) {
                return res.status(400).json({ success: false, msg: "Please verify your email first." });
            }

            const match = await validatePassword(password, findExisitingEmail.password);

            if (!match) {
                return res.status(400).json({ success: false, msg: "Incorrect password." });
            } else {
                const user = {
                    id: findExisitingEmail.id,
                    name: findExisitingEmail.name,
                    username: findExisitingEmail.username,
                    email: findExisitingEmail.email,
                    group_id: findExisitingEmail.group_id //changes for travel agency
                };
                const token = jwt.sign(user, process.env.JWT_SECRET);

                const production = process.env.NODE_ENV === "production";
                await res.cookie("tripmate_token", token, {
                    httpOnly: true,
                    secure: production ? true : false,
                    sameSite: production ? "none" : "lax"
                })
                return res.json({ success: true, msg: "User login successfully.", data: user, token });
            }
        }
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
};

exports.logout = async function logout(req, res) {
    res.clearCookie("tripmate_token");
    res.json({ success: true, msg: "Logged out." });
};

exports.verifyEmail = async function verifyEmail(req, res) {
    const { token } = req.params;
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        const checkUser = `SELECT * FROM users WHERE id = $1`;
        const user = await db.query(checkUser, [decoded.id]);

        if (user.rowCount > 0) {
            if (Number(user.rows[0].is_verified) === 1) {
                return res.json({ success: true, type: "Activated", msg: "Your account has been activated." });
            }
        }

        const findToken = `
            SELECT * 
            FROM verification_token 
            WHERE token = $1 AND expiry > NOW()
        `;
        const result = await db.query(findToken, [token]);

        if (result.rowCount === 0) {
            return res.status(400).json({ success: false, type: "Expired", msg: "Invalid or expired token" });
        }

        const updUser = `
            UPDATE users
            SET is_verified = $1
            WHERE id = $2
        `;
        await db.query(updUser, [1, decoded.id]);
        await db.query(`DELETE FROM verification_token WHERE token = $1`, [token]);

        return res.json({ success: true, msg: "Email verified successfully!" });
    } catch (error) {
        return res.status(500).json({ success: false, msg: error.message });
    }
}