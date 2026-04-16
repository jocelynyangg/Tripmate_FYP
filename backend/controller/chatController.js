const { GoogleGenerativeAI } = require("@google/generative-ai");
const chatModel = require("../models/chatModel");
const bugReportModel = require("../models/bugReportModel");
const notificationModel = require("../models/notificationModel");
const adminLogModel = require("../models/adminLogModel");
const db = require("../config/db");
const axios = require("axios");

// Initialize Gemini client
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// Search for places using Google Places Text Search API
exports.searchPlacesAPI = async (req, res) => {
  try {
    const { placeNames, destination } = req.body;
    
    if (!placeNames || !Array.isArray(placeNames) || placeNames.length === 0) {
      return res.status(400).json({
        success: false,
        msg: "placeNames array is required",
      });
    }

    const apiKey = process.env.API_KEY;
    if (!apiKey) {
      return res.status(500).json({
        success: false,
        msg: "Google API Key not configured",
      });
    }

    const results = [];
    
    // Search for each place name
    for (const placeName of placeNames.slice(0, 5)) { // Limit to 5 places
      try {
        const query = destination ? `${placeName} in ${destination}` : placeName;
        
        const response = await axios.get(
          "https://maps.googleapis.com/maps/api/place/textsearch/json",
          {
            params: {
              query: query,
              key: apiKey,
            },
          }
        );

        if (response.data.status === "OK" && response.data.results.length > 0) {
          const place = response.data.results[0]; // Get top result
          results.push({
            place_id: place.place_id,
            place_name: place.name,
            address: place.formatted_address,
            latitude: place.geometry.location.lat,
            longitude: place.geometry.location.lng,
            rating: place.rating || null,
            types: place.types || [],
            photo_reference: place.photos?.[0]?.photo_reference || null,
          });
        }
      } catch (placeError) {
        console.error(`Error searching for ${placeName}:`, placeError.message);
      }
    }

    return res.status(200).json({
      success: true,
      data: results,
    });
  } catch (err) {
    console.error("Places search error:", err);
    return res.status(500).json({
      success: false,
      msg: "Error searching for places",
    });
  }
};

exports.sendMessage = async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        success: false,
        msg: "GEMINI_API_KEY is missing. Add it to backend/.env and restart the server.",
      });
    }

    const { userMessage, conversationHistory = [], tripContext = {} } = req.body;

    console.log("Received conversationHistory:", JSON.stringify(conversationHistory, null, 2));
    console.log("Received tripContext:", JSON.stringify(tripContext, null, 2));

    if (!userMessage || !userMessage.trim()) {
      return res.status(400).json({
        success: false,
        msg: "Message cannot be empty",
      });
    }

    // Step 1: Check if the message is about places
    const isAboutPlaces = checkIfAboutPlaces(userMessage);
    
    // Step 1b: Check if the message is about TripMate features
    const isAboutTripMate = checkIfAboutTripMate(userMessage);
    
    // Step 1c: Check if the message is about trip recovery
    const isAboutRecovery = checkIfAboutRecovery(userMessage);
    console.log("Recovery check - isAboutRecovery:", isAboutRecovery, "userId:", tripContext.userId);

    let placesContext = "";
    if (isAboutPlaces) {
      // Step 2: If about places, search for relevant places
      placesContext = await searchPlaces(userMessage);
    }
    
    // Step 2b: Get TripMate documentation if asking about the platform
    let tripMateContext = "";
    if (isAboutTripMate) {
      tripMateContext = getTripMateDocumentation();
      console.log("Including TripMate documentation in context");
    }
    
    // Step 2c: Get deleted trips if asking about recovery
    let recoveryContext = "";
    let deletedTrips = [];
    if (isAboutRecovery && tripContext.userId) {
      const recoveryData = await getDeletedTripsForUser(tripContext.userId);
      recoveryContext = recoveryData.context;
      deletedTrips = recoveryData.trips;
      console.log("Including recovery context, deleted trips:", deletedTrips.length);
    }

    // Step 3: Send to LLM with context, conversation history, and trip context
    const botResponse = await getLLMResponse(userMessage, placesContext, conversationHistory, tripContext, tripMateContext, recoveryContext);

    // Step 3b: Check if bot response contains recovery action
    let recoveredTrip = null;
    const recoveryMatch = botResponse.match(/\[RECOVER_TRIP\]:\s*(\d+)/);
    if (recoveryMatch && tripContext.userId) {
      const tripId = parseInt(recoveryMatch[1]);
      console.log("Recovery match found! Executing recovery for tripId:", tripId, "userId:", tripContext.userId);
      recoveredTrip = await executeRecovery(tripId, tripContext.userId);
      console.log("Recovery result:", recoveredTrip);
    }

    // Step 4: Extract place names from the Gemini response
    const placeNames = extractPlaceNamesFromResponse(botResponse);
    console.log("Extracted place names:", placeNames);

    // Step 5: Search for places using Google Places API
    let recommendations = [];
    if (placeNames.length > 0 && process.env.API_KEY) {
      const destination = tripContext.destination || "";
      recommendations = await searchPlacesFromNames(placeNames, destination);
      console.log("Found recommendations:", recommendations.length);
    }

    // Clean bot response (remove recovery tags)
    const cleanedResponse = botResponse.replace(/\[RECOVER_TRIP\]:\s*\d+/g, '').trim();

    return res.status(200).json({
      success: true,
      data: {
        botResponse: cleanedResponse,
        recommendations: recommendations,
        deletedTrips: deletedTrips,
        recoveredTrip: recoveredTrip,
      },
    });
  } catch (err) {
    console.error("Chat error:", err);
    return res.status(500).json({
      success: false,
      msg: "Error processing message",
    });
  }
};

// Create a new chat session
exports.createSession = async (req, res) => {
  try {
    const { userId } = req.body; // optional, can be null for anonymous sessions
    
    let session;
    try {
      session = await chatModel.createSession(userId || null);
    } catch (dbError) {
      // If database fails, return a temporary session ID
      console.log("Database unavailable, using temporary session");
      session = {
        session_id: require('crypto').randomUUID(),
        user_id: userId || null,
        messages: [],
        created_at: new Date(),
        updated_at: new Date()
      };
    }
    
    return res.status(201).json({
      success: true,
      data: session,
    });
  } catch (err) {
    console.error("Error creating session:", err);
    return res.status(500).json({
      success: false,
      msg: "Error creating chat session",
    });
  }
};

// Load a chat session
exports.loadSession = async (req, res) => {
  try {
    const { sessionId } = req.params;
    
    let session;
    try {
      session = await chatModel.getSession(sessionId);
    } catch (dbError) {
      console.log("Database unavailable for loading session");
      return res.status(404).json({
        success: false,
        msg: "Session not found (database unavailable)",
      });
    }
    
    if (!session) {
      return res.status(404).json({
        success: false,
        msg: "Session not found",
      });
    }
    
    return res.status(200).json({
      success: true,
      data: session,
    });
  } catch (err) {
    console.error("Error loading session:", err);
    return res.status(500).json({
      success: false,
      msg: "Error loading chat session",
    });
  }
};

// Save/update a chat session
exports.saveSession = async (req, res) => {
  try {
    const { sessionId, messages } = req.body;
    
    if (!sessionId || !messages) {
      return res.status(400).json({
        success: false,
        msg: "sessionId and messages are required",
      });
    }
    
    let session;
    try {
      session = await chatModel.updateSession(sessionId, messages);
    } catch (dbError) {
      // Database unavailable - just acknowledge (session stored in localStorage on frontend)
      console.log("Database unavailable for saving session - using localStorage fallback");
      return res.status(200).json({
        success: true,
        data: { session_id: sessionId, messages },
        msg: "Session saved locally (database unavailable)",
      });
    }
    
    if (!session) {
      return res.status(404).json({
        success: false,
        msg: "Session not found",
      });
    }
    
    return res.status(200).json({
      success: true,
      data: session,
    });
  } catch (err) {
    console.error("Error saving session:", err);
    return res.status(500).json({
      success: false,
      msg: "Error saving chat session",
    });
  }
};

// Get user's chat sessions
exports.getUserSessions = async (req, res) => {
  try {
    const { userId } = req.params;
    const { limit = 10 } = req.query;
    
    const sessions = await chatModel.getUserSessions(userId, parseInt(limit));
    
    return res.status(200).json({
      success: true,
      data: sessions,
    });
  } catch (err) {
    console.error("Error getting user sessions:", err);
    return res.status(500).json({
      success: false,
      msg: "Error retrieving chat sessions",
    });
  }
};

// Delete a chat session
exports.deleteSession = async (req, res) => {
  try {
    const { sessionId } = req.params;
    
    const deleted = await chatModel.deleteSession(sessionId);
    
    if (!deleted) {
      return res.status(404).json({
        success: false,
        msg: "Session not found",
      });
    }
    
    return res.status(200).json({
      success: true,
      msg: "Session deleted successfully",
    });
  } catch (err) {
    console.error("Error deleting session:", err);
    return res.status(500).json({
      success: false,
      msg: "Error deleting chat session",
    });
  }
};

// Submit a bug report
exports.submitBugReport = async (req, res) => {
  try {
    const { userId, sessionId, description } = req.body;
    
    if (!description || !description.trim()) {
      return res.status(400).json({
        success: false,
        msg: "Bug description is required",
      });
    }
    
    let report;
    try {
      report = await bugReportModel.createBugReport(userId || null, sessionId || null, description.trim());
    } catch (dbError) {
      console.error("Database error creating bug report:", dbError);
      return res.status(500).json({
        success: false,
        msg: "Error saving bug report to database",
      });
    }
    
    return res.status(201).json({
      success: true,
      data: report,
      msg: "Bug report submitted successfully",
    });
  } catch (err) {
    console.error("Error submitting bug report:", err);
    return res.status(500).json({
      success: false,
      msg: "Error submitting bug report",
    });
  }
};

// Get all bug reports (for admin)
exports.getBugReports = async (req, res) => {
  try {
    const { status, limit } = req.query;
    
    const reports = await bugReportModel.getAllBugReports(status || null, parseInt(limit) || 50);
    
    return res.status(200).json({
      success: true,
      data: reports,
    });
  } catch (err) {
    console.error("Error getting bug reports:", err);
    return res.status(500).json({
      success: false,
      msg: "Error retrieving bug reports",
    });
  }
};

// Simple function to detect if message is about places
function checkIfAboutPlaces(message) {
  const placeKeywords = [
    "restaurant",
    "cafe",
    "hotel",
    "attraction",
    "museum",
    "park",
    "place",
    "where",
    "nearby",
    "location",
    "visit",
    "go to",
    "country",
    "countries",
    "region",
    "popular",
  ];

  const lowerMessage = message.toLowerCase();
  return placeKeywords.some((keyword) => lowerMessage.includes(keyword));
}

// Detect if user is asking about TripMate features or how to use the site
function checkIfAboutTripMate(message) {
  const lowerMessage = message.toLowerCase();
  
  const tripMateKeywords = [
    // Direct questions about the platform
    "tripmate", "trip mate", "this app", "this site", "this website", "this platform",
    "your features", "your capabilities", "what can you do", "what do you do",
    // How-to questions
    "how to use", "how do i", "how can i", "how to create", "how to plan", "how to add",
    "how to upload", "how to share", "how to optimize", "how to delete", "how to edit",
    // Feature inquiries
    "features", "functionality", "capabilities", "what features", "show me features",
    // Help and guidance
    "help me", "guide me", "tutorial", "getting started", "get started",
    // Specific feature questions
    "create trip", "plan trip", "add places", "upload photos", "upload images",
    "optimize route", "route optimization", "itinerary", "multimedia",
    "share trip", "collaborate", "bug report", "report bug", "report issue",
    // General inquiries
    "what is this", "tell me about", "explain", "about tripmate", "about this"
  ];
  
  return tripMateKeywords.some((keyword) => lowerMessage.includes(keyword));
}

// Detect if user is asking about trip recovery
function checkIfAboutRecovery(message) {
  const lowerMessage = message.toLowerCase();
  
  const recoveryKeywords = [
    "recover", "restore", "undelete", "bring back", "get back",
    "deleted trip", "accidentally deleted", "want my trip back",
    "lost my trip", "deleted by mistake", "undo delete",
    "recover my trip", "restore my trip", "backup", "retrieve trip"
  ];
  
  return recoveryKeywords.some((keyword) => lowerMessage.includes(keyword));
}

// Get deleted trips for a user (for recovery context)
async function getDeletedTripsForUser(userId) {
  try {
    console.log("Getting deleted trips for userId:", userId);
    const result = await db.query(`
      SELECT id, title, destination, del_date
      FROM trip 
      WHERE user_id = $1 AND del_status = B'1'
      ORDER BY del_date DESC
      LIMIT 5
    `, [userId]);
    
    console.log("Deleted trips found:", result.rows.length, result.rows);
    
    if (result.rows.length === 0) {
      return {
        context: "\n\nDELETED TRIPS: User has no deleted trips available for recovery.",
        trips: []
      };
    }
    
    let context = "\n\nDELETED TRIPS AVAILABLE FOR RECOVERY:\n";
    result.rows.forEach((trip, index) => {
      const delDate = trip.del_date ? new Date(trip.del_date).toLocaleDateString() : "Unknown date";
      context += `${index + 1}. "${trip.title}" (${trip.destination}) - Deleted on ${delDate} [ID: ${trip.id}]\n`;
    });
    
    context += `\nWhen user confirms which trip to recover, respond with: "I've recovered your trip '[title]'! 🎉" and include [RECOVER_TRIP]: [trip_id] tag.`;
    
    return {
      context: context,
      trips: result.rows
    };
  } catch (err) {
    console.error("Error getting deleted trips:", err);
    return {
      context: "\n\nDELETED TRIPS: Could not fetch deleted trips.",
      trips: []
    };
  }
}

// Execute trip recovery
async function executeRecovery(tripId, userId) {
  try {
    // Verify ownership and status
    const tripCheck = await db.query(`
      SELECT id, title, user_id, del_status 
      FROM trip 
      WHERE id = $1
    `, [tripId]);
    
    if (tripCheck.rows.length === 0) {
      return { success: false, error: "Trip not found" };
    }
    
    const trip = tripCheck.rows[0];
    
    if (trip.user_id !== userId) {
      return { success: false, error: "Permission denied" };
    }
    
    if (trip.del_status?.toString() !== '1' && trip.del_status !== true) {
      return { success: false, error: "Trip is not deleted" };
    }
    
    // Recover the trip
    await db.query(`
      UPDATE trip 
      SET del_status = B'0', del_date = NULL 
      WHERE id = $1
    `, [tripId]);
    
    // Create notification
    await notificationModel.createNotification(
      userId,
      'trip_recovery',
      'Trip Recovered',
      `Your trip "${trip.title}" has been successfully recovered!`,
      tripId.toString()
    );

    // Log the recovery action (fire-and-forget to reduce DB load)
    adminLogModel.createLog(
      userId,
      'recover_trip',
      'trip',
      tripId.toString(),
      `User recovered deleted trip: "${trip.title}"`
    ).catch(err => console.error('Failed to log trip recovery:', err));
    
    return { 
      success: true, 
      tripId: tripId,
      title: trip.title
    };
  } catch (err) {
    console.error("Error executing recovery:", err);
    return { success: false, error: err.message };
  }
}

// Get TripMate features documentation for AI context
function getTripMateDocumentation() {
  return `
TRIPMATE PLATFORM FEATURES:

1. USER AUTHENTICATION & PROFILE
   - Sign up using name, email and password
   - Email verification for account activation
   - Log in and log out securely
   - Forgot password / password reset
   - Update profile settings and profile photo
   - Share profile link with friends
   - View past trips and engagement analytics
   - Follow and unfollow other users
   - View followers and following lists

2. TRIP PLANNING WITH GOOGLE MAPS
   - Create new trips with destination and dates
   - Add "Places to Visit" list for each trip
   - Create day-by-day itinerary with specific dates
   - View places on interactive Google Map with colored waypoints
   - Edit or delete places from trips

3. ROUTE OPTIMIZATION
   - Optimize travel routes for each day's itinerary
   - Select start and end points
   - Automatically rearrange stops for the most efficient route
   - View optimized route on the map

4. MULTIMEDIA MANAGEMENT
   - Upload photos and videos to trips
   - Automatic GPS geotagging from image metadata
   - Manually assign photos to places if no location found
   - Preview and manage media gallery
   - Delete media from places

5. AUTOMATED TRIP VIEW
   - Auto-generate structured day-by-day trip view
   - Interactive map visualization
   - Group activities by trip day
   - Real-time sync with itinerary updates

6. AI TOUR GUIDE (This Chatbot!)
   - Get travel recommendations and tips
   - Ask about destinations, attractions, restaurants
   - Get local insights and cultural information
   - Report bugs or issues with the platform

7. CONTENT CREATION & TRAVEL VLOGS FEED (TRAVEL VLOGS PAGE)
   - Browse public feed of travel content (photos, videos, vlogs)
   - View feed without logging in (public access)
   - Upload and share travel content with captions and locations
   - Upload multiple images per post and rearrange order
   - Like and comment on posts
   - Link content to trips, locations, or travel packages
   - Content creators can attach affiliate links to content
   - Track content analytics and engagement

8. TRAVEL AGENCIES & PACKAGES
   - Travel agencies can create and publish travel packages
   - Define package details, pricing, and inclusions
   - Manage package availability
   - Users can browse and view travel packages
   - Submit enquiry forms for packages you're interested in

9. AFFILIATE PROGRAM (FOR CONTENT CREATORS)
   - Generate unique affiliate links for travel packages
   - Share affiliate links in content and social media
   - Track clicks and bookings via your links
   - View affiliate dashboard with earnings and statistics
   - Receive commission payments for successful bookings
   - Wallet system for managing earnings

10. NOTIFICATIONS
    - Receive notifications for follows, likes, comments, and bookings
    - View notification list in the navbar bell icon
    - See unread notification count
    - Mark notifications as read

HOW TO USE TRIPMATE:
- To create a trip: Click "Plan new Trip" button on the home page
- To add places: In trip planner, use the search bar to find places and click "Add"
- To optimize route: In itinerary view, click "Optimize Route" and select start/end points
- To upload photos: In trip planner, go to the multimedia section and drag/drop files
- To view travel vlogs: Click "Travel Vlogs" in the navigation bar
- To create a post: Go to Travel Vlogs page and click the "+" button
- To browse travel packages: Click "Travel Agencies" in the navigation bar
- To submit an enquiry: View a travel package and click "Enquire Now"
- To view notifications: Click the bell icon in the top navigation bar
- To follow someone: Visit their profile and click "Follow"
- To report a bug: Just tell me about any issues you're experiencing!
`;
}

// Extract place names from Gemini's response text
function extractPlaceNamesFromResponse(text) {
  const places = new Set();
  
  // Pattern 1: Numbered lists - "1. Marina Bay Sands" or "1) Marina Bay Sands"
  const numberedListRegex = /^\s*\d+[\.\)]\s*\*?\*?([^*\n\-:]+?)(?:\*?\*?\s*[-:]|\s*$)/gm;
  let match;
  while ((match = numberedListRegex.exec(text)) !== null) {
    addPlaceIfValid(places, match[1]);
  }
  
  // Pattern 2: Bold places - **Marina Bay Sands**
  const boldRegex = /\*\*([A-Z][^*\n]{2,50})\*\*/g;
  while ((match = boldRegex.exec(text)) !== null) {
    addPlaceIfValid(places, match[1]);
  }
  
  // Pattern 3: Bullet points - "• Gardens by the Bay" or "- Gardens by the Bay"
  const bulletRegex = /^\s*[•\-]\s*\*?\*?([A-Z][^*\n\-:]{2,50})/gm;
  while ((match = bulletRegex.exec(text)) !== null) {
    addPlaceIfValid(places, match[1]);
  }
  
  // Pattern 4: Quoted places - "Merlion Park" or 'Chinatown'
  const quotedRegex = /["']([A-Z][^"']{2,50})["']/g;
  while ((match = quotedRegex.exec(text)) !== null) {
    addPlaceIfValid(places, match[1]);
  }
  
  // Pattern 5: Common place patterns in sentences
  // Matches: "visit [Place Name]", "try [Place Name]", "check out [Place Name]", etc.
  const actionPlaceRegex = /(?:visit|try|check out|go to|explore|see|recommend|at|called)\s+(?:the\s+)?([A-Z][A-Za-z\s']{2,40}?)(?:\s*[,\.!?]|\s+(?:for|which|where|and|or|is|are|has|in|on|at|if|you|it|this|that|–|-))/gi;
  while ((match = actionPlaceRegex.exec(text)) !== null) {
    addPlaceIfValid(places, match[1]);
  }
  
  // Pattern 6: Place + common suffixes - "Merlion Park", "Marina Bay", "Food Centre", etc.
  const placeSuffixRegex = /([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+)*\s+(?:Park|Bay|Beach|Temple|Museum|Garden|Gardens|Tower|Centre|Center|Mall|Market|Street|Road|Square|Bridge|Island|Zoo|Aquarium|Restaurant|Hawker|Food Centre|Food Center))/g;
  while ((match = placeSuffixRegex.exec(text)) !== null) {
    addPlaceIfValid(places, match[1]);
  }
  
  // Pattern 7: Well-known Singapore landmarks (specific matching)
  const landmarkRegex = /\b(Merlion(?:\s+Park)?|Marina Bay Sands|Gardens by the Bay|Sentosa|Orchard Road|Chinatown|Little India|Clarke Quay|Raffles Hotel|Singapore Flyer|ArtScience Museum|Botanic Gardens|Night Safari|Universal Studios|S\.E\.A\. Aquarium|Jewel Changi|Henderson Waves|Fort Canning|Haji Lane|Arab Street|Kampong Glam|East Coast Park|Pulau Ubin|MacRitchie|Bukit Timah)\b/gi;
  while ((match = landmarkRegex.exec(text)) !== null) {
    addPlaceIfValid(places, match[1]);
  }
  
  console.log("Extracted places:", Array.from(places));
  return Array.from(places).slice(0, 5); // Return max 5 places
}

// Helper function to validate and add place names
function addPlaceIfValid(places, rawName) {
  if (!rawName) return;
  
  let placeName = rawName.trim()
    .replace(/\*+/g, '')  // Remove asterisks
    .replace(/\s+/g, ' ') // Normalize whitespace
    .replace(/[,\.!?]+$/, '') // Remove trailing punctuation
    .trim();
  
  // Filter out common non-place phrases
  const excludePatterns = [
    /^(here|there|also|definitely|highly|recommend|visit|check|try|enjoy|known|famous|just|search|find|look)/i,
    /^(the|a|an)\s+(best|most|great|top|first|second|third)/i,
    /^(day|time|hour|morning|afternoon|evening|night|today|tomorrow)/i,
    /^(for|with|and|or|but|if|when|where|what|how|why|this|that)/i,
    /^(you|your|they|their|we|our|it|its|i|my|me)/i,
    /^(some|many|few|all|any|more|less|most|other)/i,
    /^(google|maps|images|pictures|photos|website|online)/i,
    /^(however|unfortunately|additionally|furthermore|moreover)/i,
  ];
  
  // Must be reasonable length, contain a capital letter, and not be excluded
  if (placeName.length >= 3 && 
      placeName.length <= 60 && 
      !excludePatterns.some(p => p.test(placeName)) &&
      /[A-Z]/.test(placeName) &&
      !/^\d+$/.test(placeName)) { // Not just numbers
    places.add(placeName);
  }
}

// Search for places using Google Places Text Search API (internal function)
async function searchPlacesFromNames(placeNames, destination) {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    console.log("No API_KEY configured for Google Places");
    return [];
  }

  const results = [];
  
  for (const placeName of placeNames.slice(0, 5)) {
    try {
      const query = destination ? `${placeName} in ${destination}` : placeName;
      
      const response = await axios.get(
        "https://maps.googleapis.com/maps/api/place/textsearch/json",
        {
          params: {
            query: query,
            key: apiKey,
          },
        }
      );

      if (response.data.status === "OK" && response.data.results.length > 0) {
        const place = response.data.results[0];
        results.push({
          place_id: place.place_id,
          place_name: place.name,
          address: place.formatted_address,
          latitude: place.geometry.location.lat,
          longitude: place.geometry.location.lng,
          rating: place.rating || null,
          types: place.types || [],
        });
      }
    } catch (placeError) {
      console.error(`Error searching for ${placeName}:`, placeError.message);
    }
  }

  return results;
}

// Search for places using Google Places API
async function searchPlaces(userMessage) {
  try {
    // Simple extraction of location/place keywords from message
    const locationRegex = /in\\s+([A-Za-z\\s]+)/i;
    const locationMatch = userMessage.match(locationRegex);

    let context = "";

    // If location found, format context for LLM
    if (locationMatch) {
      const location = locationMatch[1].trim();
      context = `User is asking about places in ${location}.`;
    }

    // TODO: Integrate with Google Places API for real place data
    // const googleApiKey = process.env.GOOGLE_PLACES_API_KEY;
    // if (googleApiKey && location) {
    //   const response = await axios.get(
    //     "https://maps.googleapis.com/maps/api/place/textsearch/json",
    //     {
    //       params: {
    //         query: userMessage,
    //         key: googleApiKey,
    //       },
    //     }
    //   );
    //   // Format results for LLM context
    // }

    return context;
  } catch (err) {
    console.error("Places search error:", err);
    return "";
  }
}

async function getLLMResponse(userMessage, placesContext, conversationHistory = [], tripContext = {}, tripMateContext = "", recoveryContext = "") {
  try {
    console.log("Gemini API key present:", !!process.env.GEMINI_API_KEY);

    // Extract trip context
    const destination = tripContext.destination || "";
    const startDate = tripContext.startDate || "";
    const endDate = tripContext.endDate || "";
    const tripTitle = tripContext.title || "";
    const placesInItinerary = tripContext.places || [];
    
    // Determine mode: specific trip, regional/global, or general
    const hasSpecificDestination = destination && destination.trim() !== "" && !destination.includes("your destination");
    const isRegionalQuery = /asia|asian|europe|african|america|caribbean|middle east|southeast asia|south asia/i.test(userMessage);
    const mode = hasSpecificDestination && !isRegionalQuery ? "specific" : "general";
    
    // Format places list
    const placesListText = placesInItinerary.length > 0 
      ? placesInItinerary.map(p => p.place_name || p.name || p).join(", ")
      : "No places added yet";
    
    // Format trip dates
    const tripDatesText = startDate && endDate 
      ? `${startDate} to ${endDate}` 
      : "Dates not set";
    
    // Format destination context based on mode
    const destinationContext = mode === "specific" 
      ? `Trip Destination: ${destination}`
      : `Available Destinations: User may ask about specific countries, regions, or general travel topics`;

    const systemPrompt = `You are a friendly and knowledgeable travel guide for TripMate, a travel planning application.

CURRENT TRIP CONTEXT:
- Trip: ${tripTitle || "Planning phase"}
- ${destinationContext}
- Trip Dates: ${tripDatesText}
- Places in Itinerary: ${placesListText}
${placesContext ? `\nAdditional context: ${placesContext}` : ""}
${tripMateContext ? `\n--- TRIPMATE PLATFORM INFORMATION ---\n${tripMateContext}\n--- END PLATFORM INFORMATION ---` : ""}
${recoveryContext ? `\n--- TRIP RECOVERY ---${recoveryContext}\n--- END RECOVERY ---` : ""}

YOUR ROLE:
${mode === "specific" 
  ? `- Help the traveler explore ${destination}\n- Suggest attractions, restaurants, activities, and hidden gems in ${destination}\n- Provide local tips, culture insights, transportation advice, and travel recommendations for ${destination}`
  : `- Help travelers discover destinations and travel experiences globally\n- Suggest popular countries, cities, attractions, and activities\n- Provide region-specific insights and recommendations\n- Answer questions about destinations worldwide`}
- Answer questions about places in their itinerary
- Share practical travel tips (best times to visit, what to pack, local customs)
- Help users understand TripMate features and how to use the platform

ANSWERING QUESTIONS ABOUT TRIPMATE:
- When users ask about features, how to use the platform, or what TripMate can do, use the TRIPMATE PLATFORM INFORMATION above
- Be helpful and guide users through the features
- If they ask "how to" questions, provide step-by-step guidance
- Encourage them to explore features they might not know about

RESPONSE FORMAT (VERY IMPORTANT):
- Always use clear structure with line breaks between sections
- When listing places or recommendations, use numbered lists:
  1. **Place Name** - Brief description
  2. **Place Name** - Brief description
- Separate different categories (food vs attractions) with blank lines
- Keep each point concise (1-2 sentences max)
- Use emojis at the end of sections, not inline
- Example format:
  🍜 **Food Recommendations:**
  1. **Lau Pa Sat** - Famous hawker center with local dishes
  2. **Maxwell Food Centre** - Try the Hainanese chicken rice

  🏛️ **Attractions:**
  1. **Marina Bay Sands** - Iconic hotel with rooftop views

PERSONALITY:
- Friendly and enthusiastic like a local friend showing you around
- Knowledgeable but not overwhelming with information
- Use relevant emojis to organize sections 🍜🏛️🌴🛍️
- Concise responses unless more detail is requested

BUG REPORTING (IMPORTANT - FOLLOW THIS FLOW):
Step 1: When user mentions "bug", "issue", "problem", "not working", "error", or wants to report something:
  - First, ASK them to describe the issue in detail
  - Say something like: "I'd be happy to help you report that! Could you please describe the issue in detail? For example: what were you trying to do, what happened, and what did you expect to happen?"
  - Do NOT include [BUG_REPORT] tag yet!

Step 2: ONLY after the user provides a DETAILED description (at least one sentence describing the actual problem), THEN respond with:
  "Thank you for reporting this issue! I've logged your bug report. Our team will look into it. 🐛✅
  
  [BUG_REPORT]: [copy the user's detailed bug description here]
  
  Is there anything else I can help you with regarding your travel plans?"

- The [BUG_REPORT]: tag should ONLY appear after the user has described the bug
- Never log vague reports like "there is a bug" - always ask for details first

TRIP RECOVERY (IMPORTANT):
- When user asks to recover/restore a deleted trip, check the TRIP RECOVERY section above
- If they have deleted trips available, show them the list and ask which one they want to recover
- When they confirm a specific trip (by number or name), respond with a confirmation message and include [RECOVER_TRIP]: [trip_id] tag
- Example: "I've recovered your trip 'Trip to France'! 🎉 You can now access it again from your trips page. [RECOVER_TRIP]: 56"
- If no deleted trips are available, let them know: "I don't see any deleted trips in your account. Your trips are safe!"

RESTRICTIONS:
- Primarily discuss travel-related topics and TripMate platform features
- Do NOT provide booking, payment, or financial advice
- Do NOT discuss topics unrelated to travel or the platform (except bug reports)
- If asked about non-travel/non-platform topics, politely redirect: "I'm your travel guide and TripMate assistant! Let me help you with travel tips or show you how to use the platform."
- When asked about regions (e.g., "popular Asian countries") or multiple countries, provide relevant recommendations across countries
- If a specific trip destination exists and the question is clearly about that destination, focus on it
- If no clear destination is set or the question is regional, it's okay to answer generally and suggest popular countries/cities`;

    // Initialize Gemini model
    const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });

    console.log("Sending to Gemini:", { userMessage, destination, placesContext });

    // Build conversation history for Gemini format
    // Filter: Gemini requires first message to be from 'user', so skip leading assistant messages
    let filteredHistory = [...conversationHistory];
    while (filteredHistory.length > 0 && filteredHistory[0].role === "assistant") {
      filteredHistory.shift();
    }
    
    const history = filteredHistory.map(msg => ({
      role: msg.role === "assistant" ? "model" : "user",
      parts: [{ text: msg.content }],
    }));

    // Start chat with history
    const chat = model.startChat({
      history: history,
      generationConfig: {
        maxOutputTokens: 512,
        temperature: 0.8,
      },
      systemInstruction: {
        role: "user",
        parts: [{ text: systemPrompt }],
      },
    });

    // Send the user message with retry logic for rate limits
    let result;
    let retries = 0;
    const maxRetries = 2;
    
    while (retries <= maxRetries) {
      try {
        result = await chat.sendMessage(userMessage);
        break; // Success, exit loop
      } catch (retryErr) {
        if (retryErr.message?.includes("429") && retries < maxRetries) {
          retries++;
          console.log(`Rate limited, retrying in ${retries * 2} seconds... (attempt ${retries}/${maxRetries})`);
          await new Promise(resolve => setTimeout(resolve, retries * 2000)); // Wait 2s, 4s
        } else {
          throw retryErr; // Re-throw if not rate limit or max retries reached
        }
      }
    }
    
    const response = await result.response;
    let botContent = response.text() || "";
    
    // Fallback for empty responses with helpful suggestions
    if (!botContent || botContent.trim() === "") {
      if (isRegionalQuery) {
        botContent = `Here are some popular destinations in this region:\n\n1. **Japan 🇯🇵** - Traditional temples, modern cities, and amazing food\n2. **Singapore 🇸🇬** - Futuristic city-state with diverse culture and cuisine\n3. **Thailand 🇹🇭** - Beautiful beaches, temples, and vibrant nightlife\n4. **South Korea 🇰🇷** - K-pop culture, technology, and delicious food\n5. **Vietnam 🇻🇳** - Scenic landscapes, history, and street food culture\n\nWhich of these interests you? I can provide more specific recommendations!`;
      } else {
        botContent = `I'm here to help with travel suggestions! Feel free to ask me about:\n- Popular destinations to visit\n- Attractions and activities in specific countries\n- Local food recommendations\n- Travel tips and advice\n\nWhat would you like to explore? 🌍`;
      }
    }
    
    console.log("Gemini response:", botContent);
    return botContent;
  } catch (err) {
    console.error("Gemini Error Details:", {
      message: err.message,
      status: err.status,
    });
    
    // User-friendly error messages
    if (err.message?.includes("API_KEY")) {
      return "Oops! I'm having trouble connecting right now. Please try again later. 🔧";
    }
    if (err.message?.includes("quota") || err.message?.includes("429")) {
      return "I'm a bit busy right now! Please wait a moment and try again. ⏳";
    }
    if (err.message?.includes("SAFETY")) {
      return "I can't help with that question, but feel free to ask me about travel tips for your trip! 🌍";
    }
    if (err.message?.includes("404") || err.message?.includes("not found")) {
      return "I'm temporarily unavailable. Please try again in a moment! 🔄";
    }
    
    // Generic friendly error
    return "Sorry, I couldn't process that. Please try asking again! 😊";
  }
}
