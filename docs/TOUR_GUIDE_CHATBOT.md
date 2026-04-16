# TripMate Tour Guide Chatbot

## Overview

The Tour Guide Chatbot is an AI-powered travel assistant integrated into TripMate's trip planning pages. It uses Google's Gemini 2.0 Flash model to provide personalized travel recommendations for users' trips.

## Features

### 1. Context-Aware Conversations
The chatbot is aware of the user's current trip context:
- **Destination** (e.g., Singapore)
- **Trip dates** (start and end date)
- **Places already in itinerary**

This allows the AI to give relevant, personalized recommendations.

### 2. Smart Place Extraction & Map Integration
When the AI recommends places, they automatically appear on the map:

**Flow:**
```
1. User asks: "Where should I eat?"
        ↓
2. Backend sends message to Gemini AI
        ↓
3. Gemini responds: "Try Lau Pa Sat and Maxwell Food Centre!"
        ↓
4. Backend extracts place names using regex patterns
        ↓
5. Backend calls Google Places Text Search API for each place
        ↓
6. Google returns: place_id, coordinates, address, rating
        ↓
7. Backend sends to frontend: { botResponse, recommendations: [...] }
        ↓
8. Frontend shows orange markers on map with "Add to Places" button
```

### 3. One-Click Add to Itinerary
Users can click the orange recommendation markers on the map to see place details, then click "Add to Places" to instantly add it to their trip.

### 4. Session Persistence
Chat sessions are saved to the database, allowing users to continue conversations across page refreshes.

### 5. Rate Limit Handling
Automatic retry logic with exponential backoff when hitting Gemini API rate limits.

---

## Technical Implementation

### Files Modified/Created

#### Backend

| File | Purpose |
|------|---------|
| `backend/controller/chatController.js` | Main chat logic, Gemini integration, place extraction |
| `backend/routes/chat.js` | API routes for chat endpoints |
| `backend/models/chatModel.js` | Database operations for chat sessions |

#### Frontend

| File | Purpose |
|------|---------|
| `frontend/src/components/chat-bubble.js` | Chat UI component with floating bubble |
| `frontend/src/components/map.js` | Map with recommendation markers |
| `frontend/src/pages/trip/plan.js` | Trip planning page, integrates ChatBubble and Map |
| `frontend/src/styles/chat-bubble.css` | Chat styling |

---

## API Endpoints

### POST `/api/chat/message`
Send a message and get AI response with place recommendations.

**Request:**
```json
{
  "userMessage": "What are good halal restaurants?",
  "conversationHistory": [
    { "role": "user", "content": "Hello" },
    { "role": "assistant", "content": "Hi! I'm your tour guide..." }
  ],
  "tripContext": {
    "destination": "Singapore",
    "title": "Trip to Singapore",
    "startDate": "2026-01-04",
    "endDate": "2026-01-08",
    "places": [{ "place_name": "Marina Bay Sands" }]
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "botResponse": "🍜 **Halal Food Recommendations:**\n1. **Zam Zam** - Famous for murtabak...",
    "recommendations": [
      {
        "place_id": "ChIJ...",
        "place_name": "Zam Zam Restaurant",
        "address": "697 North Bridge Rd, Singapore",
        "latitude": 1.3025,
        "longitude": 103.8594,
        "rating": 4.2
      }
    ]
  }
}
```

### POST `/api/chat/session/create`
Create a new chat session.

### GET `/api/chat/session/load/:sessionId`
Load an existing chat session.

### POST `/api/chat/session/save`
Save messages to a session.

---

## Place Extraction Logic

The `extractPlaceNamesFromResponse()` function uses multiple regex patterns to detect place names:

1. **Numbered lists**: `1. Marina Bay Sands`
2. **Bold text**: `**Marina Bay Sands**`
3. **Bullet points**: `• Gardens by the Bay`
4. **Quoted names**: `"Merlion Park"`
5. **Action phrases**: `visit Marina Bay`, `try Lau Pa Sat`
6. **Place suffixes**: Words ending with Park, Beach, Temple, Museum, etc.
7. **Known landmarks**: Specific Singapore landmarks (Merlion, Sentosa, etc.)

---

## Environment Variables

Add these to `backend/.env`:

```env
# Gemini AI for Chatbot
GEMINI_API_KEY=your_gemini_api_key_here

# Google Maps/Places API (already exists)
API_KEY=your_google_api_key_here
```

---

## Database Schema

### Table: `chat_sessions`

```sql
CREATE TABLE chat_sessions (
    id SERIAL PRIMARY KEY,
    session_id UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    trip_id INTEGER REFERENCES trip(id) ON DELETE CASCADE,
    messages JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_chat_sessions_user_id ON chat_sessions(user_id);
CREATE INDEX idx_chat_sessions_trip_id ON chat_sessions(trip_id);
CREATE INDEX idx_chat_sessions_session_id ON chat_sessions(session_id);
```

---

## Map Marker Colors

| Marker Type | Color | Description |
|-------------|-------|-------------|
| Selected Places | Teal (#46CDCF) | Places in "Places to Visit" list |
| Itinerary | Various colors | Day-coded colors for itinerary items |
| AI Recommendations | Orange (#FF6B35) | AI-suggested places with ★ icon |

---

## Rate Limiting

Gemini API has rate limits on the free tier:
- ~15 requests per minute
- ~1500 requests per day

The chatbot handles this with:
1. **Automatic retry** - Retries up to 2 times with exponential backoff (2s, 4s delays)
2. **User-friendly error** - Shows "I'm a bit busy right now! Please wait a moment and try again. ⏳"

---

## Future Improvements

- [ ] Add trip_id to chat sessions for per-trip conversations
- [ ] Support multiple languages
- [ ] Add voice input support
- [ ] Cache frequent place searches
- [ ] Add "Show all recommendations" toggle button
- [ ] Support for other destinations (currently optimized for Singapore landmarks)

---

## Dependencies

### Backend
- `@google/generative-ai` - Gemini AI SDK
- `axios` - HTTP client for Google Places API

### Frontend
- Google Maps JavaScript API with Places library

---

## Testing

1. Navigate to a trip planning page: `/trip/plan/:tripId`
2. Click the chat bubble (💬) in the bottom-right corner
3. Ask about places: "What are the best attractions?"
4. Check that:
   - AI responds with structured list
   - Orange markers appear on map
   - Clicking marker shows info window with "Add to Places" button
   - Adding place moves it to "Places to Visit" list

---

## Troubleshooting

### "I'm a bit busy right now" error
- **Cause**: Gemini API rate limit (429)
- **Fix**: Wait 1-2 minutes before trying again

### No markers appearing on map
- **Cause**: Place names not being extracted from response
- **Fix**: Check backend logs for "Extracted places:" output

### Chat not loading previous messages
- **Cause**: Session ID mismatch or database connection issue
- **Fix**: Check localStorage for `chatSessionId`, verify database connection

---

## Author

Implemented by: Rafael Kamil  
Date: January 2026  
Branch: `rafael-kamil`



Files Modified	Changes
chatController.js	Gemini AI integration, place extraction, retry logic
chat.js	Added search-places endpoint
chat-bubble.js	Simplified to use backend recommendations
map.js	Orange recommendation markers with "Add to Places"
plan.js	Integration of recommendations with map
chat-bubble.css	20% larger chat, better formatting
TOUR_GUIDE_CHATBOT.md	New - Full documentation
