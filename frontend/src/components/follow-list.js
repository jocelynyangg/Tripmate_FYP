import { Avatar } from "@mui/material";
import axios from "axios";
import { useEffect, useState } from "react";
import { getCloudinaryImageList } from "../common/utils";
import Snackbar from "./snackbar";
import { useNavigate } from "react-router-dom";
import Loading from "./loading";

export default function FollowList({ authenticated, value, user, currentUser }) {
    const navigate = useNavigate();
    const [loadingPage, setLoadingPage] = useState(true);
    const [tab, setTab] = useState(value);
    const [followers, setFollowers] = useState(null);
    const [following, setFollowing] = useState(null);
    const [snackbar, setSnackbar] = useState({ open: false });
    const list = tab === "followers" ? followers : following;

    const handleCloseSnackbar = () => {
        setSnackbar(prev => ({ ...prev, open: false }));
    };

    const fetchFollows = () => {
        axios.get(`/api/follow/followers/${user}`)
            .then(async (res) => {
                if (res.data.success) {
                    let data = res.data.data;
                    data = await getCloudinaryImageList(data);
                    // data = await getImageList(data, "profile_photo");
                    setFollowers(data);
                }
            })
            .catch((err) => {
                if (err.response) {
                    console.error(`Failed to get user: ${err.response.data.msg ?? "Server Error: " + err.message}`);
                }
            })

        axios.get(`/api/follow/following/${user}`)
            .then(async (res) => {
                if (res.data.success) {
                    let data = res.data.data;
                    data = await getCloudinaryImageList(data);
                    // data = await getImageList(data, "profile_photo");
                    setFollowing(data);
                }
            })
            .catch((err) => {
                if (err.response) {
                    console.error(`Failed to get user: ${err.response.data.msg ?? "Server Error: " + err.message}`);
                }
            })
    }

    const followUser = (username) => {
        axios.post(`/api/follow/follow/${user}`, { following_username: username })
            .then(async (res) => {
                if (res.data.success) {
                    fetchFollows();
                }
            })
            .catch((err) => {
                if (err.response) {
                    setSnackbar(`Failed to get user: ${err.response.data.msg ?? "Server Error: " + err.message}`);
                }
            })
    }

    const unfollowUser = (username) => {
        axios.post(`/api/follow/unfollow/${user}`, { following_username: username })
            .then(async (res) => {
                if (res.data.success) {
                    fetchFollows();
                }
            })
            .catch((err) => {
                if (err.response) {
                    setSnackbar(`Failed to get user: ${err.response.data.msg ?? "Server Error: " + err.message}`);
                }
            })
    }

    useEffect(() => {
        if (authenticated) {
            fetchFollows();
        }
    }, [loadingPage])

    useEffect(() => {
        if (list) {
            setLoadingPage(false)
        }
    }, [list])

    return (
        <>
            <Snackbar
                open={snackbar.open}
                message={snackbar.message}
                severity={snackbar.severity}
                onClose={handleCloseSnackbar}
            />
            <div className="follow-list">
                <div className="tab-nav">
                    <div className={`nav-item ${tab === "followers" ? "active" : ""}`} onClick={() => setTab("followers")}>
                        {followers?.length ?? 0} Followers
                    </div>
                    <div className={`nav-item ${tab === "following" ? "active" : ""}`} onClick={() => setTab("following")}>
                        {following?.length ?? 0} Following
                    </div>
                </div>

                <div className="tab-content">
                    {loadingPage ?
                        <Loading /> :
                        list?.length > 0 ? (
                            list.map(item => (
                                <div className="follow-item" key={item.id}>
                                    <div className="d-flex align-items-center">
                                        <Avatar
                                            className="profile-photo"
                                            src={item.profile_photo}
                                            onClick={() => navigate(`/u/${item.username}`)}
                                        />
                                        <div className="name">
                                            <span onClick={() => navigate(`/u/${item.username}`)}>{item.name}</span><br />
                                            <span className="username">@{item.username}</span>
                                        </div>
                                    </div>
                                    {item.id !== currentUser &&
                                        ((tab === "followers" && !item.followed) ?
                                            <button className="small-button blue" onClick={() => followUser(item.username)}>
                                                Follow
                                            </button>
                                            :
                                            <button className="small-button" onClick={() => unfollowUser(item.username)}>
                                                Following
                                            </button>
                                        )
                                    }
                                </div>
                            ))
                        ) : (
                            <div className="empty-container">
                                <div className="empty-message">No {tab} found.</div>
                            </div>
                        )
                    }
                </div>
            </div>
        </>
    )
}