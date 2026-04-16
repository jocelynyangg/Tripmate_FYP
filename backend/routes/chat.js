const express = require("express");
const router = express.Router();
const chatController = require("../controller/chatController");

// Chat message endpoint - processes user message with LLM
router.post("/message", chatController.sendMessage);

// Search places using Google Places API
router.post("/search-places", chatController.searchPlacesAPI);

// Session management routes
router.post("/session/create", chatController.createSession);
router.get("/session/load/:sessionId", chatController.loadSession);
router.post("/session/save", chatController.saveSession);
router.get("/session/user/:userId", chatController.getUserSessions);
router.delete("/session/:sessionId", chatController.deleteSession);

// Bug report routes
router.post("/bug-report", chatController.submitBugReport);
router.get("/bug-reports", chatController.getBugReports);

module.exports = router;
