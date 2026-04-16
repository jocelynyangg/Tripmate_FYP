const { getFollowers, getFollowing } = require("../models/followModel");
const { checkUser, getAllUsers, getUserById, updateUser, getUserByUsername, getUsers, getUsersNoAdmin } = require("../models/userModel");
const streamifier = require("streamifier");
const cloudinary = require("cloudinary").v2;

exports.fetchUsers = async function fetchUsers(req, res) {
    try {
        const users = await getAllUsers();
        return res.json({ success: true, data: users });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
};

exports.fetchUserUsers = async function fetchUserUsers(req, res) {
    try {
        const users = await getUsers();
        return res.json({ success: true, data: users });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
};

exports.fetchUsersNoAdmin = async function fetchUsersNoAdmin(req, res) {
    try {
        const users = await getUsersNoAdmin();
        return res.json({ success: true, data: users });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
};

exports.fetchCurrentUser = async function fetchCurrentUser(req, res) {
    try {
        const { id } = req.user;
        var followedByUser = false;
        const user = await getUserById(id);

        if (!user || !id) {
            return res.status(404).json({ success: false, msg: "User not found." });
        }

        var followers = await getFollowers(id);
        const following = await getFollowing(id);

        if (followers.find(user => user.id === user.id)) {
            followedByUser = true;
        }
        
        const data = { ...user, followers: followers, following: following, followedByUser };
        return res.json({ success: true, data: data });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
};


exports.fetchUserByUsername = async function fetchUserByUsername(req, res) {
    try {
        const currentUser = req.user;
        const { username } = req.params;
        var followedByUser = false;
        const user = await getUserByUsername(username);

        if (!user) {
            return res.status(404).json({ success: false, msg: "User not found." });
        }

        const followers = await getFollowers(user.id);
        const following = await getFollowing(user.id);
        
        if (followers.find(u => u.id === currentUser?.id)) {
            followedByUser = true;
        }
        const data = { ...user, followers: followers, following: following, followedByUser };
        return res.json({ success: true, data: data });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
};

// exports.updateUserById = async function updateUserById(req, res) {
//     try {
//         const { id } = req.params;
//         const { name, username, email, profile_photo } = req.body.formData;

//         const checkItem = [
//             { column: "username", value: username },
//             { column: "email", value: email },
//         ];

//         if (!id) {
//             return res.status(400).json({ success: false, msg: "User not found." });
//         } else if ((name ?? '') === '') {
//             return res.status(400).json({ success: false, msg: "Name is required." });
//         } else if ((username ?? '') === '') {
//             return res.status(400).json({ success: false, msg: "Username is required." });
//         } else if ((email ?? '') === '') {
//             return res.status(400).json({ success: false, msg: "Email is required." });
//         }

//         for (const item of checkItem) {
//             const result = await checkUser(id, item.column, item.value);

//             if (result.found === false) {
//                 return res.status(400).json({ success: false, msg: result.msg });
//             }
//         }

//         await updateUser(id, name, username, email, profile_photo);
//         return res.json({ success: true, msg: "Updated successfully." });
//     } catch (err) {
//         console.error(err);
//         return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
//     }
// };

exports.updateUserById = async function updateUserById(req, res) {
    try {
        const { id } = req.params;

        if (!id) {
            return res.status(400).json({ success: false, msg: "User not found." });
        }
        const data = JSON.parse(req.body.data);
        const { name, username, email } = data;

        if (!name) {
            return res.status(400).json({ success: false, msg: "Name is required." });
        }
        if (!username) {
            return res.status(400).json({ success: false, msg: "Username is required." });
        }
        if (!email) {
            return res.status(400).json({ success: false, msg: "Email is required." });
        }

        const checkItem = [
            { column: "username", value: username },
            { column: "email", value: email },
        ];

        for (const item of checkItem) {
            const result = await checkUser(id, item.column, item.value);
            if (!result.found) {
                return res.status(400).json({ success: false, msg: result.msg });
            }
        }

        let profile_photo = data.profile_photo;

        if (req.file) {
            const uploadResult = await new Promise((resolve, reject) => {
                const stream = cloudinary.uploader.upload_stream(
                    {
                        folder: "tripmate/profile",
                        public_id: `${email}_${id}`,
                        overwrite: true,
                    },
                    (err, result) => err ? reject(err) : resolve(result)
                );

                streamifier.createReadStream(req.file.buffer).pipe(stream);
            });

            profile_photo = `v${uploadResult.version}/${uploadResult.public_id}.${uploadResult.format}`;
        }

        await updateUser(id, name, username, email, profile_photo);

        return res.json({ success: true, msg: "Updated successfully." });

    } catch (err) {
        console.error(err);
        return res.status(500).json({ success: false, msg: "Server error: " + err.message });
    }
};
