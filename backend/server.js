const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const bodyParser = require("body-parser");
const dotenv = require("dotenv");
dotenv.config();
require('dotenv').config();

// Cloudinary Setup
const cloudinary = require("cloudinary").v2;

cloudinary.config({
    cloud_name: process.env.CLOUD_NAME,
    api_key: process.env.CLOUD_API_KEY,
    api_secret: process.env.CLOUD_API_SECRET,
});

const blobRoutes = require("./routes/blob.js");
const userRoutes = require("./routes/user.js");
const authRoutes = require("./routes/auth.js");
const followRoutes = require("./routes/follow.js");
const placeRoutes = require("./routes/place.js");
const imagesRoutes = require("./routes/image.js");
const multimediaRoutes = require("./routes/multimedia.js");
const tripRoutes = require("./routes/trip.js");
const chatRoutes = require("./routes/chat.js");
const packageRoutes = require("./routes/package.js");
const enquiriesRoutes = require("./routes/enquiries.js");
const contentRoutes = require("./routes/content.js");
const affiliateRoutes = require("./routes/affiliate.js");
const adminRoutes = require("./routes/admin.js");
const notificationRoutes = require("./routes/notification.js");
const emailInviteRoute = require('./routes/emailinv.js');

const PORT = process.env.PORT || 5000;
const AZURE_API_DOMAIN = process.env.AZURE_API_DOMAIN;
const AZURE_APP_DOMAIN = process.env.AZURE_APP_DOMAIN;

const app = express();

app.set("trust proxy", 1);
const server = http.createServer(app);
app.use(express.json());


app.use(bodyParser.json());
app.use(cookieParser());
app.use(
    cors({
        origin: AZURE_APP_DOMAIN,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        credentials: true
    })
);
app.get("/", (req, res) => res.send("API running on Azure."));

app.use(userRoutes);
app.use(authRoutes);
app.use(blobRoutes);
app.use(followRoutes);
app.use(placeRoutes);
app.use(imagesRoutes);
app.use(multimediaRoutes);
app.use(tripRoutes);
app.use("/api/chat", chatRoutes);
app.use("/enquiries", enquiriesRoutes);
app.use(packageRoutes);
app.use(require("./routes/agencyTerms"));
app.use(contentRoutes);
app.use(affiliateRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/notifications", notificationRoutes);
app.use('/api/emailinv', emailInviteRoute);

server.listen(PORT, () => {
    console.log(`Server and WebSockets are running on port ${PORT}`);
});

// 4. Initialize Socket.io
const io = new Server(server, {
    cors: {
        origin: process.env.AZURE_APP_DOMAIN || "http://localhost:3000",
        methods: ["GET", "POST"],
        credentials: true
    }
});

// 5. Presence Logic
let activeUsers = {};

io.on('connection', (socket) => {
    socket.on('join-trip', ({ tripId, user }) => {
        socket.join(tripId);
        if (!activeUsers[tripId]) activeUsers[tripId] = [];

        // Add user to the list for this trip
        if (!activeUsers[tripId].find(u => u.id === user.id)) {
            activeUsers[tripId].push({ ...user, socketId: socket.id });
        }

        // Broadcast the updated list to everyone looking at this trip
        io.to(tripId).emit('presence-update', activeUsers[tripId]);
    });

    socket.on('disconnect', () => {
        for (const tripId in activeUsers) {
            activeUsers[tripId] = activeUsers[tripId].filter(u => u.socketId !== socket.id);
            io.to(tripId).emit('presence-update', activeUsers[tripId]);
        }
    });
});
