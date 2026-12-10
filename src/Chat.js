import React, { useState, useRef, useEffect } from 'react';
import './Chat.css';

function Chat() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState(null);
  const [turnstileLoaded, setTurnstileLoaded] = useState(false);
  const [consent, setConsent] = useState(false);
  const [showConsent, setShowConsent] = useState(false);
  const messagesEndRef = useRef(null);
  const turnstileRef = useRef(null);

  useEffect(() => {
    // Load Cloudflare Turnstile script
    if (process.env.REACT_APP_TURNSTILE_SITE_KEY) {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
      script.async = true;
      script.defer = true;
      script.onload = () => setTurnstileLoaded(true);
      document.head.appendChild(script);
    } else {
      // If no Turnstile key, consider it "loaded" (will skip verification)
      setTurnstileLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (turnstileLoaded && process.env.REACT_APP_TURNSTILE_SITE_KEY && !turnstileToken) {
      window.turnstile?.render(turnstileRef.current, {
        sitekey: process.env.REACT_APP_TURNSTILE_SITE_KEY,
        callback: (token) => setTurnstileToken(token),
      });
    }
  }, [turnstileLoaded, turnstileToken]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!input.trim() || isLoading || isComplete) return;

    const userMessage = { role: 'user', content: input.trim() };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: newMessages,
          turnstileToken,
        }),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.error || 'Failed to send message');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let assistantMessage = { role: 'assistant', content: '' };
      setMessages([...newMessages, assistantMessage]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('0:')) {
            const content = line.slice(2).replace(/^"(.*)"$/, '$1');
            assistantMessage.content += content;
            setMessages([...newMessages, { ...assistantMessage }]);
          }
        }
      }

      // After a few exchanges, show consent checkbox
      if (newMessages.length >= 6 && !showConsent) {
        setShowConsent(true);
      }
    } catch (error) {
      console.error('Chat error:', error);
      setMessages([
        ...newMessages,
        {
          role: 'assistant',
          content: `Sorry, something went wrong. Please try again or email us at hello@butteredbothsides.com`,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmitBrief = async () => {
    if (!consent) {
      alert('Please accept the privacy terms to submit your enquiry.');
      return;
    }

    setIsLoading(true);

    // Generate a structured brief from the conversation
    const brief = {
      contact: extractContactInfo(messages),
      projectSummary: extractProjectSummary(messages),
      goals: extractGoals(messages),
      features: extractFeatures(messages),
      timeline: extractTimeline(messages),
      budgetBand: extractBudget(messages),
      openQuestions: [],
      transcript: messages,
      submittedAt: new Date().toISOString(),
    };

    try {
      const response = await fetch('/api/submit-brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brief, consent }),
      });

      if (!response.ok) {
        throw new Error('Failed to submit brief');
      }

      setIsComplete(true);
      setMessages([
        ...messages,
        {
          role: 'assistant',
          content: `Thanks so much! I've passed your details to Nico, and he'll be in touch personally within the next few days. Looking forward to chatting more about your project.`,
        },
      ]);
    } catch (error) {
      console.error('Submit error:', error);
      alert('Failed to submit. Please try again or email us directly at hello@butteredbothsides.com');
    } finally {
      setIsLoading(false);
    }
  };

  if (!turnstileLoaded) {
    return (
      <div className="chat-loading">
        <p>Loading chat...</p>
      </div>
    );
  }

  return (
    <div className="chat-container">
      {/* Hidden Turnstile widget */}
      {process.env.REACT_APP_TURNSTILE_SITE_KEY && (
        <div ref={turnstileRef} style={{ position: 'absolute', left: '-9999px' }} />
      )}

      <div className="chat-messages">
        {messages.length === 0 && (
          <div className="chat-welcome">
            <p>👋 Hey there! I'm here to learn about your project.</p>
            <p>Tell me what you're looking to build, and I'll ask a few questions to get the details.</p>
          </div>
        )}

        {messages.map((msg, i) => (
          <div key={i} className={`chat-message chat-message-${msg.role}`}>
            <div className="chat-message-label">{msg.role === 'user' ? 'You' : 'Interviewer'}</div>
            <div className="chat-message-content">{msg.content}</div>
          </div>
        ))}

        {isLoading && (
          <div className="chat-message chat-message-assistant">
            <div className="chat-message-label">Interviewer</div>
            <div className="chat-message-content chat-typing">
              <span />
              <span />
              <span />
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {!isComplete && (
        <form className="chat-input-form" onSubmit={handleSend}>
          <input
            type="text"
            className="chat-input"
            placeholder="Type your message..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isLoading}
            maxLength={2000}
          />
          <button type="submit" className="chat-send-btn" disabled={isLoading || !input.trim()}>
            <span className="chat-send-icon">→</span>
          </button>
        </form>
      )}

      {showConsent && !isComplete && (
        <div className="chat-consent">
          <label className="chat-consent-label">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            <span>
              I agree to the{' '}
              <a href="#privacy" onClick={(e) => e.preventDefault()}>
                privacy terms
              </a>
            </span>
          </label>
          <button
            className="chat-submit-brief-btn"
            onClick={handleSubmitBrief}
            disabled={!consent || isLoading}
          >
            Submit enquiry
          </button>
        </div>
      )}

      {isComplete && (
        <div className="chat-complete-message">
          <p>✓ Enquiry submitted successfully</p>
        </div>
      )}
    </div>
  );
}

// Helper functions to extract info from conversation
function extractContactInfo(messages) {
  const contact = { name: '', email: '', phone: '', company: '' };
  const text = messages.map((m) => m.content).join(' ');

  // Basic extraction logic (could be enhanced)
  const emailMatch = text.match(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/);
  if (emailMatch) contact.email = emailMatch[0];

  return contact;
}

function extractProjectSummary(messages) {
  // Extract from early user messages
  const earlyMessages = messages.slice(0, 5).filter((m) => m.role === 'user');
  return earlyMessages.map((m) => m.content).join(' ');
}

function extractGoals(messages) {
  return [];
}

function extractFeatures(messages) {
  return [];
}

function extractTimeline(messages) {
  return '';
}

function extractBudget(messages) {
  return '';
}

export default Chat;
