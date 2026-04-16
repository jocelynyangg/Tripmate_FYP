const { createFollow, getFollowers, getFollowing, deleteFollow, isFollowing } = require("../models/followModel");
const { getUserByUsername } = require("../models/userModel");

exports.fetchFollowers = async function fetchFollowers(req, res) {
    try {
        const { id } = req.params;
        const currentUserId = req.user?.id;
        const result = await getFollowers(id);

        const followers = await Promise.all(
            result.map(async (follower) => {
                const followed = await isFollowing(currentUserId, follower.id);
                return { ...follower, followed };
            })
        );

        return res.json({ success: true, data: followers });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
};

exports.fetchFollowing = async function fetchFollowing(req, res) {
    try {
        const { id } = req.params;
        const following = await getFollowing(id);

        return res.json({ success: true, data: following });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
};

exports.followUser = async function followUser(req, res) {
    try {
        const { id } = req.params;
        const { following_username } = req.body;

        const result = await getUserByUsername(following_username);
        const following_id = result.id;
        
        if (!id) {
            return res.status(400).json({ success: false, msg: "User not found." });
        } else if (!following_id) {
            return res.status(400).json({ success: false, msg: "Following user not found." });
        } else if (id == following_id) {
            return res.status(400).json({ success: false, msg: "Error following user, please contact administrator." });
        }

        await createFollow(id, following_id);
        return res.json({ success: true, msg: "Follow successfully." });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
};

exports.unfollowUser = async function unfollowUser(req, res) {
    try {
        const { id } = req.params;
        const { following_username } = req.body;

        const result = await getUserByUsername(following_username);
        const following_id = result.id;
        
        if (!id) {
            return res.status(400).json({ success: false, msg: "User not found." });
        } else if (!following_id) {
            return res.status(400).json({ success: false, msg: "Following user not found." });
        } else if (id == following_id) {
            return res.status(400).json({ success: false, msg: "Error following user, please contact administrator." });
        }

        await deleteFollow(id, following_id);
        return res.json({ success: true, msg: "Unfollow successfully." });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
};
