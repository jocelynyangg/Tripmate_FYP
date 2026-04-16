import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import "../styles/chat-bubble.css";

// Helper function to generate UUID (v4)
function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

const LEGACY_SESSION_KEY = "chatSessionId";
const getSessionStorageKey = (tripId) => (tripId ? `${LEGACY_SESSION_KEY}:${tripId}` : LEGACY_SESSION_KEY);

function ChatBubble({ tripId, tripContext, onPlaceRecommendations, userId }) {
  const [isOpen, setIsOpen] = useState(false);
  const [sessionActive, setSessionActive] = useState(false);
  const [sessionId, setSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [cachedRecommendations, setCachedRecommendations] = useState([]);
  const messagesEndRef = useRef(null);
  const chatWindowRef = useRef(null);
  const [chatSize, setChatSize] = useState({ width: 420, height: 550 });

  const resetChatState = (shouldClose = false) => {
    if (shouldClose) {
      setIsOpen(false);
    }
    setSessionActive(false);
    setSessionId(null);
    setMessages([]);
    setInputValue("");
    setLoading(false);
    setCachedRecommendations([]);
  };

  // Clear legacy key so trips don't bleed into each other
  useEffect(() => {
    localStorage.removeItem(LEGACY_SESSION_KEY);
  }, []);

  // Load or reset chat when trip changes
  useEffect(() => {
    resetChatState(true);
    clearRecommendations();

    if (!tripId) return;

    const savedSessionId = localStorage.getItem(getSessionStorageKey(tripId));
    if (savedSessionId) {
      loadSession(savedSessionId);
    }
  }, [tripId]);

  // Save session to database whenever messages change
  useEffect(() => {
    if (sessionId && sessionActive && messages.length > 0) {
      saveSessionToDatabase();
    }
  }, [messages, sessionId, sessionActive]);

  const loadSession = async (sid) => {
    try {
      const response = await axios.get(`/api/chat/session/load/${sid}`);
      if (response.data.success && response.data.data) {
        const session = response.data.data;
        setSessionId(session.session_id);
        setSessionActive(true);
        
        // Convert database messages format to UI format
        const loadedMessages = session.messages.map((msg, idx) => ({
          id: Date.now() + idx,
          text: msg.content,
          sender: msg.role === "assistant" ? "bot" : "user"
        }));
        setMessages(loadedMessages);
      }
    } catch (err) {
      console.error("Error loading session:", err);
      // If session not found or error, start fresh
      localStorage.removeItem(getSessionStorageKey(tripId));
    }
  };

  const saveSessionToDatabase = async () => {
    if (!sessionId || messages.length === 0) return;

    try {
      // Convert UI messages to LLM format
      const formattedMessages = messages
        .filter(m => m.sender !== "system") // exclude system messages if any
        .map(m => ({
          role: m.sender === "bot" ? "assistant" : "user",
          content: m.text
        }));

      await axios.post("/api/chat/session/save", {
        sessionId,
        messages: formattedMessages
      });
    } catch (err) {
      console.error("Error saving session:", err);
    }
  };

  const toggleChat = () => {
    const wasOpen = isOpen;
    setIsOpen((prev) => !prev);
    
    if (wasOpen) {
      // Hide markers when chat is closed
      clearRecommendations();
    } else if (cachedRecommendations.length && onPlaceRecommendations) {
      // Restore markers when chat reopens
      onPlaceRecommendations(cachedRecommendations);
    }

    // Auto-start session on first open if no active session
    if (!wasOpen && !sessionActive) {
      startNewSession();
    }
  };

  const startNewSession = async () => {
    try {
      // Create session in database
      const response = await axios.post("/api/chat/session/create", {
        userId: userId || null
      });

      if (response.data.success) {
        const newSessionId = response.data.data.session_id;
        setSessionId(newSessionId);
        localStorage.setItem(getSessionStorageKey(tripId), newSessionId);
      } else {
        const newSessionId = generateUUID();
        setSessionId(newSessionId);
        localStorage.setItem(getSessionStorageKey(tripId), newSessionId);
      }
    } catch (err) {
      console.error("Error creating session:", err);
      const newSessionId = generateUUID();
      setSessionId(newSessionId);
      localStorage.setItem(getSessionStorageKey(tripId), newSessionId);
    }

    setSessionActive(true);
    
    // Personalized welcome message based on trip destination
    const destination = tripContext?.destination || "your destination";
    setMessages([{
      id: Date.now(),
      text: `Hello! I'm your tour guide for ${destination}. 🌍 Ask me about places to visit, local food, travel tips, or anything about your trip!`,
      sender: "bot"
    }]);
  };

  const endChatSession = async () => {
    if (sessionId) {
      await saveSessionToDatabase();
      localStorage.removeItem(getSessionStorageKey(tripId));
    }

    resetChatState(true);
    clearRecommendations();
  };

  const handleSend = async () => {
    const text = inputValue.trim();
    if (!text || !sessionActive || loading) return;

    // Build conversation history BEFORE adding new message
    const conversationHistory = messages
      .filter(m => m.sender !== "system") // Exclude system messages
      .map(m => ({
        role: m.sender === "bot" ? "assistant" : "user",
        content: m.text
      }));
    
    console.log("Sending conversationHistory:", conversationHistory);

    // Add user message to chat UI
    const userMessage = { id: Date.now(), text, sender: "user" };
    setMessages((prev) => [...prev, userMessage]);
    setInputValue("");
    setLoading(true);

    try {
      // Send message to backend with full conversation history and trip context
      // Backend will return both botResponse AND recommendations in one response
      const response = await axios.post("/api/chat/message", {
        userMessage: text,
        conversationHistory: conversationHistory,
        tripContext: { ...tripContext, userId: userId }
      });

      if (response.data.success) {
        const { botResponse, recommendations, recoveredTrip } = response.data.data;
        
        // Add bot response to chat
        const botMessage = {
          id: Date.now(),
          text: botResponse,
          sender: "bot",
        };
        setMessages((prev) => [...prev, botMessage]);
        
        // Check if a trip was recovered
        if (recoveredTrip && recoveredTrip.success) {
          console.log("Trip recovered successfully:", recoveredTrip);
          // The notification is created on the backend
        }
        
        // Check if the response contains a bug report tag and save it
        const bugReportMatch = botResponse.match(/\[BUG_REPORT\]:\s*(.+?)(?:\n|$)/);
        if (bugReportMatch && bugReportMatch[1]) {
          try {
            await axios.post("/api/chat/bug-report", {
              userId: userId || null,
              sessionId: sessionId,
              description: bugReportMatch[1].trim()
            });
            console.log("Bug report saved successfully");
          } catch (bugErr) {
            console.error("Error saving bug report:", bugErr);
          }
        }
        
        // Pass recommendations to parent (from backend, already searched via Google Places API)
        if (recommendations && recommendations.length > 0 && onPlaceRecommendations) {
          console.log("Received recommendations from backend:", recommendations);
          setCachedRecommendations(recommendations);
          onPlaceRecommendations(recommendations);
        }
      } else {
        setMessages((prev) => [...prev, {
          id: Date.now(),
          text: "Sorry, I couldn't process that. Please try again.",
          sender: "bot",
        }]);
      }
    } catch (err) {
      console.error("Chat error:", err);
      setMessages((prev) => [...prev, {
        id: Date.now(),
        text: "Error connecting to chat service. Please try again.",
        sender: "bot",
      }]);
    } finally {
      setLoading(false);
    }
  };

  // Clear recommendations when chat is closed
  const clearRecommendations = () => {
    if (onPlaceRecommendations) {
      onPlaceRecommendations([]);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSend();
    }
  };

  useEffect(() => {
    // Auto-scroll to bottom when a new message is added
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  // Top-left resize handler
  const handleResizeMouseDown = (e) => {
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const startWidth = chatSize.width;
    const startHeight = chatSize.height;

    const handleMouseMove = (moveEvent) => {
      const deltaX = startX - moveEvent.clientX;
      const deltaY = startY - moveEvent.clientY;
      const newWidth = Math.max(300, Math.min(startWidth + deltaX, window.innerWidth * 0.9));
      const newHeight = Math.max(350, Math.min(startHeight + deltaY, window.innerHeight * 0.8));
      setChatSize({ width: newWidth, height: newHeight });
    };

    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  return (
    <div className="chat-bubble-container">
      {/* Chat Window */}
      {isOpen && (
        <div 
          className="chat-window" 
          ref={chatWindowRef}
          style={{ width: chatSize.width, height: chatSize.height }}
        >
          {/* Top-left resize handle */}
          <div 
            className="chat-resize-handle"
            onMouseDown={handleResizeMouseDown}
            title="Drag to resize"
          />
          <div className="chat-header">
            <h3>TripMate Tour Guide</h3>
            <button
              className="chat-close-btn"
              onClick={toggleChat}
              aria-label="Close chat"
            >
              ×
            </button>
          </div>
          <div className="chat-messages">
            {!sessionActive ? (
              <div className="chat-welcome">
                <p>Welcome to Chat Support!</p>
                <button className="chat-start-btn" onClick={startNewSession}>
                  Start New Chat
                </button>
              </div>
            ) : (
              <>
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`chat-message ${
                      m.sender === "bot" ? "chat-message--bot" : "chat-message--self"
                    }`}
                  >
                    {m.text}
                  </div>
                ))}
                {loading && (
                  <div className="chat-message chat-message--bot">
                    <div className="typing-indicator">
                      <span></span>
                      <span></span>
                      <span></span>
                    </div>
                  </div>
                )}
                {/* Bubble option to end session */}
                <div className="chat-bubble-option" onClick={endChatSession}>
                  🔴 End Chat Session
                </div>
              </>
            )}
            <div ref={messagesEndRef} />
          </div>
          {sessionActive && (
            <div className="chat-input-area">
              <input
                type="text"
                placeholder="Type a message..."
                className="chat-input"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
              />
              <button
                className="chat-send-btn"
                onClick={handleSend}
                disabled={!inputValue.trim()}
              >
                Send
              </button>
            </div>
          )}
        </div>
      )}

      {/* Chat Button */}
      {!isOpen && (
        <button
            className="chat-button"
            onClick={toggleChat}
            aria-label="Open chat"
            title="Open chat"
        >
        💬
        </button>
      )}
    </div>
  );
}

export default ChatBubble;
