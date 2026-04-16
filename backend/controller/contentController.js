const { getAllPosts, createPost, deletePost, getUserPosts, createComment, getPostComments, getPostLikes, createLike, deleteLike, getPost, getPostMedia, createContentMedia, updatePost, deleteContentMedia, getPostMediaById, getAllPublicPosts } = require("../models/contentModel");
const streamifier = require("streamifier");
const cloudinary = require("cloudinary").v2;

const upload_preset = "content_post";

exports.fetchPosts = async function fetchPosts(req, res) {
    try {
        const { id } = req.user;

        if (!id) {
            return res.status(404).json({ success: false, msg: "User not found." });
        }

        const posts = await getAllPosts(id);
        const allContentIds = posts.map(p => p.id);

        const medias = await getPostMedia(allContentIds);
        const mediaMap = {};
        for (const media of medias) {
            if (!mediaMap[media.content_id]) {
                mediaMap[media.content_id] = [];
            }
            mediaMap[media.content_id].push(media);
        }

        const finalPosts = posts.map(post => ({
            ...post,
            images: mediaMap[post.id] || []
        }))

        return res.json({ success: true, data: finalPosts });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
};

exports.fetchPublicPosts = async function fetchPublicPosts(req, res) {
    try {
        const posts = await getAllPublicPosts();
        const allContentIds = posts.map(p => p.id);

        const medias = await getPostMedia(allContentIds);
        const mediaMap = {};
        for (const media of medias) {
            if (!mediaMap[media.content_id]) {
                mediaMap[media.content_id] = [];
            }
            mediaMap[media.content_id].push(media);
        }

        const finalPosts = posts.map(post => ({
            ...post,
            images: mediaMap[post.id] || []
        }))

        return res.json({ success: true, data: finalPosts });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
};

exports.fetchUserPosts = async function fetchUserPosts(req, res) {
    try {
        // const { id } = req.user;
        const { profile_u_id } = req.params;

        if (!profile_u_id) {
            return res.status(404).json({ success: false, msg: "User not found." });
        }

        // const posts = await getUserPosts(id);
        const posts = await getUserPosts(profile_u_id);
        const allContentIds = posts.map(p => p.id);

        const medias = await getPostMedia(allContentIds);
        const mediaMap = {};
        for (const media of medias) {
            if (!mediaMap[media.content_id]) {
                mediaMap[media.content_id] = [];
            }
            mediaMap[media.content_id].push(media);
        }

        const finalPosts = posts.map(post => ({
            ...post,
            images: mediaMap[post.id] || []
        }))

        return res.json({ success: true, data: finalPosts });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
};

exports.fetchPost = async function fetchPost(req, res) {
    try {
        const { id } = req.user;
        const content_id = req.params.id;

        if (!id) {
            return res.status(404).json({ success: false, msg: "User not found." });
        }

        const post = await getPost(id, content_id);
        const images = await getPostMediaById(content_id);
        const finalPost = { ...post, images };

        return res.json({ success: true, data: finalPost });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
};

exports.create = async function create(req, res) {
    try {
        const { id } = req.user;
        const post = JSON.parse(req.body.post);
        const files = req.files;

        if (!id) {
            return res.status(404).json({ success: false, msg: "Please login first to create new post." });
        }

        if (!files || !files.length) {
            return res.status(400).json({ success: false, msg: "Post image is required." });
        }

        const content_id = await createPost(id, post);

        // upload image to cloudinary
        const uploadResults = await Promise.all(
            files.map((file) => {
                return new Promise((resolve, reject) => {
                    const stream = cloudinary.uploader.upload_stream(
                        { upload_preset, resource_type: "auto" },
                        (err, result) =>
                            err ? reject(err) : resolve(result)
                    );

                    streamifier.createReadStream(file.buffer).pipe(stream);
                });
            })
        );

        const mediaRecords = uploadResults.map((result, index) => ({
            content_id: content_id,
            media_url: `v${result.version}/${result.public_id}.${result.format}`,
            media_type: result.resource_type === "video" ? "video" : "image",
            media_order: index
        }));

        for (const media of mediaRecords) {
            await createContentMedia(media);
        }

        return res.json({ success: true, msg: "Post created successfully.", data: content_id })
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}

function normalizeCloudinaryUrl(url) {
    if (!url) return null;
    if (url.startsWith("v")) return url;
    const match = url.match(/\/upload\/(.+)$/);
    return match ? match[1] : null;
}

exports.update = async function update(req, res) {
    try {
        const content_id = req.params.id;
        const post = JSON.parse(req.body.post);
        const files = req.files || [];
        const oldImages = post.old_images || [];

        if (!content_id) {
            return res.status(404).json({ success: false, msg: "Post not found." });
        }

        await updatePost(content_id, post);
        const oldMedia = await getPostMediaById(content_id);

        const keptImages = oldMedia.filter(media =>
            oldImages.some(img => normalizeCloudinaryUrl(img.media_url) === media.media_url)
        );

        // Delete old media from Cloudinary
        for (const media of oldMedia) {
            const stillExists = oldImages.find(img => normalizeCloudinaryUrl(img.media_url) === media.media_url);
            if (!stillExists) {
                const match = media.media_url.match(/v\d+\/(.+)\.\w+$/);
                if (match) {
                    try {
                        await cloudinary.uploader.destroy(match[1]);
                        await deleteContentMedia(media.media_url);
                    } catch (err) {
                        console.error("Cloudinary delete error:", err.message);
                    }
                }
            }
        }

        let order = 0;
        if (keptImages.length) {
            order = Math.max(...keptImages.map(img => img.media_order)) + 1;
        }

        if (files.length) {
            const uploadResults = await Promise.all(
                files.map((file) => {
                    return new Promise((resolve, reject) => {
                        const stream = cloudinary.uploader.upload_stream(
                            { upload_preset },
                            (err, result) =>
                                err ? reject(err) : resolve(result)
                        );

                        streamifier.createReadStream(file.buffer).pipe(stream);
                    });
                })
            );

            console.log(uploadResults)
            const mediaRecords = uploadResults.map((result, index) => ({
                content_id: content_id,
                media_url: `v${result.version}/${result.public_id}.${result.format}`,
                media_type: result.resource_type === "video" ? "video" : "image",
                media_order: order + index
            }));

            for (const media of mediaRecords) {
                await createContentMedia(media);
            }
        }

        return res.json({ success: true, msg: "Post updated successfully.", data: content_id })
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}

exports.remove = async function remove(req, res) {
    try {
        const { id } = req.params;

        if (!id) {
            return res.status(404).json({ success: false, msg: "Post not found." });
        }

        const result = await deletePost(id);

        return res.json({ success: true, msg: "Post deleted successfully.", data: result })
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}

exports.fetchComments = async function fetchComments(req, res) {
    try {
        const { id } = req.params;

        if (!id) {
            return res.status(404).json({ success: false, msg: "Post not found." });
        }

        const comments = await getPostComments(id);
        return res.json({ success: true, data: comments });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}

exports.addComment = async function addComment(req, res) {
    try {
        const { id } = req.user;
        const { comment } = req.body;

        if (!id) {
            return res.status(404).json({ success: false, msg: "Please login first to comment on this post." });
        }

        const result = await createComment(id, comment);

        return res.json({ success: true, msg: "Comment submitted.", data: result })
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}

exports.fetchLikes = async function fetchLikes(req, res) {
    try {
        const { id } = req.params;

        if (!id) {
            return res.status(404).json({ success: false, msg: "Post not found." });
        }

        const likes = await getPostLikes(id);
        return res.json({ success: true, data: likes });
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}

exports.likePost = async function likePost(req, res) {
    try {
        const { id } = req.user;
        const content_id = req.params.id;

        if (!id) {
            return res.status(404).json({ success: false, msg: "Please login first to comment on this post." });
        }

        const result = await createLike(id, content_id);

        return res.json({ success: true, msg: "Post liked.", data: result })
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}

exports.unlikePost = async function unlikePost(req, res) {
    try {
        const { id } = req.user;
        const content_id = req.params.id;

        if (!id) {
            return res.status(404).json({ success: false, msg: "Please login first to comment on this post." });
        }

        const result = await deleteLike(id, content_id);

        return res.json({ success: true, msg: "Post unliked.", data: result })
    } catch (err) {
        console.error(err);
        return res.status(err.status ?? 500).json({ success: false, msg: "Server error: " + err.message });
    }
}