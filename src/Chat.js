import React, { useEffect, useRef, useState } from 'react';
import './Chat.css';

const TURNSTILE_SITE_KEY = process.env.REACT_APP_TURNSTILE_SITE_KEY;
const TURNSTILE_SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const CONTACT_EMAIL = 'hello@butteredbothsides.com';
const MAX_MESSAGE_CHARS = 2000;
const MIN_TURNS_FOR_MANUAL_SUBMIT = 3;
const MARKERS = /<<(READY|END)>>/g;
const PARTIAL_MARKER = /<<?[A-Z]*>?$/;

const NOTICES = {
  unavailable: "The project chat isn't available right now, sorry.",
  rate_limited: "You've started a few chats in the last hour, so we've paused new ones for a bit.",
  daily_cap: "The project chat has had a busy day and is resting until tomorrow.",
  verification_failed: "We couldn't confirm you're human. Refresh the page to try again.",
  session_expired: 'This chat session has expired. Refresh the page to start again.',
  rejected: "Sorry, that message couldn't be sent.",
  network: 'Something went wrong on our side.',
  turn_limit: "That's as long as one chat can go. Tick the box below to send Nico what we have.",
  ended: 'This chat has ended.',
  missing_email: "Nico needs an email address to reply to. Pop it in the chat, then try again.",
};

const visibleText = (text) => text.replace(MARKERS, '').replace(PARTIAL_MARKER, '').trim();

let turnstileScript;
function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!turnstileScript) {
    turnstileScript = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = TURNSTILE_SCRIPT;
      script.async = true;
      script.onload = () => resolve(window.turnstile);
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }
  return turnstileScript;
}

function Chat({ active = true, onShowPrivacy }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [phase, setPhase] = useState(TURNSTILE_SITE_KEY ? 'verifying' : 'chatting');
  const [notice, setNotice] = useState(null);
  const [consent, setConsent] = useState(false);

  const sessionTokenRef = useRef(null);
  const turnstileWidgetRef = useRef(null);
  const turnstileContainerRef = useRef(null);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const canType = phase === 'chatting' || phase === 'ready';
  const userTurns = messages.filter((m) => m.role === 'user').length;
  const showSubmit =
    sessionTokenRef.current &&
    (phase === 'ready' || phase === 'submitting' || (canType && userTurns >= MIN_TURNS_FOR_MANUAL_SUBMIT));

  useEffect(() => {
    if (active && canType && !isSending) inputRef.current?.focus({ preventScroll: true });
  }, [active, canType, isSending]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, notice, phase]);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return undefined;
    let cancelled = false;

    const startSession = async (turnstileToken) => {
      setNotice(null);
      try {
        const response = await fetch('/api/chat-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ turnstileToken }),
        });
        const data = await response.json().catch(() => ({}));
        if (cancelled) return;
        if (response.ok && data.sessionToken) {
          sessionTokenRef.current = data.sessionToken;
          window.turnstile?.remove(turnstileWidgetRef.current);
          turnstileWidgetRef.current = null;
          setPhase('chatting');
          return;
        }
        if (data.code === 'verification_failed') {
          window.turnstile?.reset(turnstileWidgetRef.current);
          setNotice({ text: "That didn't work. Please try the check again." });
          return;
        }
        block(data.code);
      } catch {
        if (!cancelled) block('network');
      }
    };

    loadTurnstile()
      .then((turnstile) => {
        if (cancelled || !turnstileContainerRef.current || turnstileWidgetRef.current !== null) return;
        turnstileWidgetRef.current = turnstile.render(turnstileContainerRef.current, {
          sitekey: TURNSTILE_SITE_KEY,
          theme: 'dark',
          appearance: 'always',
          callback: startSession,
          'error-callback': () => {
            setNotice({ text: "The check couldn't load properly. Refresh the page to try again.", email: true });
          },
        });
      })
      .catch(() => {
        if (!cancelled) block('verification_failed');
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const block = (code) => {
    setPhase(code === 'turn_limit' ? 'ready' : 'blocked');
    setNotice({ text: NOTICES[code] || NOTICES.network, email: code !== 'turn_limit' });
  };

  const handleSend = async (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || isSending || !canType) return;

    const history = [...messages, { role: 'user', content: text }];
    setMessages(history);
    setInput('');
    setNotice(null);
    setIsSending(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: history,
          sessionToken: sessionTokenRef.current,
          website: honeypot,
        }),
      });

      if (!response.ok) {
        const { code } = await response.json().catch(() => ({}));
        if (code === 'message_too_long') {
          setMessages(messages);
          setInput(text);
          setNotice({ text: `Please keep each message under ${MAX_MESSAGE_CHARS} characters.` });
          return;
        }
        block(code);
        return;
      }

      const sessionToken = response.headers.get('X-Chat-Session');
      if (sessionToken) sessionTokenRef.current = sessionToken;

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let raw = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        raw += decoder.decode(value, { stream: true });
        setMessages([...history, { role: 'assistant', content: visibleText(raw) }]);
      }

      if (!visibleText(raw)) throw new Error('Empty reply');
      setMessages([...history, { role: 'assistant', content: visibleText(raw) }]);
      if (raw.includes('<<END>>')) {
        setPhase('ended');
        setNotice({ text: NOTICES.ended, email: true });
      } else if (raw.includes('<<READY>>')) {
        setPhase('ready');
      }
    } catch {
      setMessages(history);
      block('network');
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmitBrief = async () => {
    if (!consent || phase === 'submitting') return;
    const previousPhase = phase;
    setPhase('submitting');
    setNotice(null);

    try {
      const response = await fetch('/api/submit-brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionToken: sessionTokenRef.current,
          transcript: messages,
          consent: true,
          website: honeypot,
        }),
      });
      const data = await response.json().catch(() => ({}));

      if (response.ok || data.code === 'already_submitted') {
        setPhase('done');
        setMessages((current) => [
          ...current,
          {
            role: 'assistant',
            content:
              "Thanks so much! Your brief is on its way to Nico, and he'll be in touch personally. " +
              `If you don't hear back within a few working days, email ${CONTACT_EMAIL}.`,
          },
        ]);
        return;
      }
      if (data.code === 'missing_email') {
        setPhase(previousPhase === 'ready' ? 'ready' : 'chatting');
        setNotice({ text: NOTICES.missing_email });
        return;
      }
      block(data.code);
    } catch {
      block('network');
    }
  };

  const lastMessage = messages[messages.length - 1];
  const showTyping = isSending && lastMessage?.role === 'user';

  return (
    <div className="chat-container">
      <div className="chat-messages" aria-live="polite">
        {phase === 'verifying' && (
          <div className="chat-gate">
            <p className="chat-gate-title">Quick check before we chat</p>
            <p>This keeps bots out of the chat. It only takes a second.</p>
            <div className="chat-turnstile" ref={turnstileContainerRef} />
          </div>
        )}

        {messages.length === 0 && phase !== 'verifying' && phase !== 'blocked' && (
          <div className="chat-welcome">
            <p>Hey there! I&apos;m here to learn about your project.</p>
            <p>Tell me what you&apos;re looking to build, and I&apos;ll ask a few questions to get the details.</p>
          </div>
        )}

        {messages.map((msg, i) =>
          msg.content ? (
            <div key={i} className={`chat-message chat-message-${msg.role}`}>
              <div className="chat-message-label">{msg.role === 'user' ? 'You' : 'Interviewer'}</div>
              <div className="chat-message-content">{msg.content}</div>
            </div>
          ) : null
        )}

        {showTyping && (
          <div className="chat-message chat-message-assistant">
            <div className="chat-message-label">Interviewer</div>
            <div className="chat-message-content chat-typing" aria-label="Interviewer is typing">
              <span />
              <span />
              <span />
            </div>
          </div>
        )}

        {notice && (
          <div className="chat-notice" role="status">
            <p>{notice.text}</p>
            {notice.email && (
              <p>
                You can always email Nico at <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
              </p>
            )}
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {canType && (
        <form className="chat-input-form" onSubmit={handleSend}>
          <div className="honeypot" aria-hidden="true">
            <label htmlFor="chat-website">Website</label>
            <input
              id="chat-website"
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />
          </div>
          <input
            ref={inputRef}
            type="text"
            className="chat-input"
            placeholder={messages.length ? 'Type your reply…' : 'What would you like built?'}
            aria-label="Message"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isSending}
            maxLength={MAX_MESSAGE_CHARS}
          />
          <button
            type="submit"
            className="chat-send-btn"
            disabled={isSending || !input.trim()}
            aria-label="Send message"
          >
            <span className="chat-send-icon">→</span>
          </button>
        </form>
      )}

      {showSubmit && (
        <div className="chat-consent">
          <label className="chat-consent-label">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              disabled={phase === 'submitting'}
            />
            <span>
              I agree that Buttered Both Sides may use the details in this chat to contact me about my
              project, as set out in the{' '}
              <a
                href="#privacy"
                onClick={(e) => {
                  if (onShowPrivacy) {
                    e.preventDefault();
                    onShowPrivacy();
                  }
                }}
              >
                privacy note
              </a>
              .
            </span>
          </label>
          <button
            className="chat-submit-brief-btn"
            onClick={handleSubmitBrief}
            disabled={!consent || phase === 'submitting' || isSending}
          >
            {phase === 'submitting' ? 'Sending…' : 'Send to Nico'}
          </button>
        </div>
      )}

      {phase === 'done' && (
        <div className="chat-complete-message" role="status">
          <p>✓ Brief sent to Nico</p>
        </div>
      )}
    </div>
  );
}

export default Chat;
