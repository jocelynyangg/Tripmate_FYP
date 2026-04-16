const express = require('express');
const db = require("../config/db");
const multer = require("multer");
const upload = multer();
const { ensureAuthenticated, optionalAuthenticated } = require('../middleware/passport.js');
const { fetchUsers, fetchCurrentUser, fetchUserByUsername, updateUserById, fetchUserUsers, fetchUsersNoAdmin } = require('../controller/userController.js');

const app = express.Router();

app.get('/api/users/all', fetchUsers);
app.get('/api/users/user', fetchUserUsers);
app.get('/api/users/no_admin', fetchUsersNoAdmin);
app.get('/api/users/current', ensureAuthenticated, fetchCurrentUser);
app.get('/api/users/byUsername/:username', optionalAuthenticated, fetchUserByUsername);
app.post('/api/users/update/:id', ensureAuthenticated, upload.single("image"), updateUserById);


// GET ALL AGENCIES (PUBLIC)
app.get("/agencies", async (req, res) => {
  try {
    const result = await db.query(`
      SELECT id, name, profile_photo
      FROM users
      WHERE group_id = 2
      ORDER BY name ASC
    `);

    res.json(result.rows);
  } catch (err) {
    console.error("FETCH AGENCIES ERROR:", err);
    res.status(500).json({ error: "Failed to fetch agencies" });
  }
});






module.exports = app;