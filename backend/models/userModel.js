const db = require('../config/db.js');
const bcrypt = require("bcrypt");
const { getUserGroupId } = require('./commonModel.js');

exports.getAllUsers = async function getAllUsers() {
    const result = await db.query("SELECT * FROM users");
    return result.rows;
};

exports.getUsers = async function getUsers() {
    const result = await db.query("SELECT * FROM users WHERE group_id = 1");
    return result.rows;
};

exports.getUsersNoAdmin = async function getUsers() {
    const result = await db.query("SELECT * FROM users WHERE group_id <> 4");
    return result.rows;
};

exports.getUserById = async function getUserById(id) {
    const result = await db.query("SELECT * FROM users WHERE id = $1", [id]);
    return result.rows[0];
};

exports.getUserByUsername = async function getUserByUsername(username) {
    const result = await db.query("SELECT * FROM users WHERE username = $1", [username]);
    return result.rows[0];
};

exports.getUserByEmail = async function getUserByEmail(email) {
    const result = await db.query("SELECT * FROM users WHERE email = $1", [email]);
    return result.rows[0];
};

exports.createUser = async function createUser(name, username, password, email, group) {
    var group_id = group;
    if (!group) {
        group_id = await getUserGroupId();
    }
    const result = await db.query(`
        INSERT INTO users (name, username, password, email, group_id)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id
    `, [name, username, password, email, group_id]);
    return result.rows[0].id;
};

exports.updateUser = async function updateUser(id, name, username, email, profile_photo) {
    const result = await db.query(`
        UPDATE users
        SET name = $1, username = $2, email = $3, profile_photo = $4
        WHERE id = $5
        RETURNING *
    `, [name, username, email, profile_photo, id]);
    return result.rows[0];
};

exports.checkUser = async function (id, column, value) {
    const result = await db.query(`
        SELECT * FROM users WHERE id != $1 AND ${column} = $2
    `, [id, value]);

    if (result.rowCount > 0) {
        const item = column.charAt(0).toUpperCase() + column.slice(1);
        const err = `${item} already taken.`;
        return { found: false, msg: err };
    } else {
        return { found: true };
    }
};

exports.validatePassword = async function validatePassword(inputPassword, hashedPassword) {
    return await bcrypt.compare(inputPassword, hashedPassword);
};