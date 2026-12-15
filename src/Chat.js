import React, { useEffect, useRef, useState } from 'react';
import { pickOpening, suggestionsFor } from './chatOpenings';
import { contactFromMessages, isValidEmail, isValidPhone } from './contactDetails';
import './Chat.css';

const CONTACT_EMAIL = 'hello@butteredbothsides.com';
const MAX_MESSAGE_CHARS = 2000;
const MARKERS = /<<(READY|HANDOFF|END)>>/g;
const PARTIAL_MARKER = /<<?[A-Z]*>?$/;
const TYPE_MS = 18;

const NOTICES = {
  unavailable: "The project chat isn't available right now, sorry.",
  rate_limited: "You've started a few chats in the last hour, so we've paused new ones for a bit.",
  daily_cap: "The project chat has had a busy day and is resting until tomorrow.",
  verification_failed: "We couldn't confirm you're human. Refresh the page to try again.",
  session_expired: 'This chat session has expired. Refresh the page to start again.',
  rejected: "Sorry, that message couldn't be sent.",
  network: 'Something went wrong on our side.',
  turn_limit: "That's as long as one chat can go. You can still email Nico if you'd like.",
  ended: 'This chat has ended.',
  missing_email: 'Please add an email address Nico can reply to.',
  missing_name: 'Please add your name.',
  invalid_contact: 'Please check the contact details.',
  send_failed: "The brief couldn't be sent. Please try again.",
};

const HANDOFF_CONFIRM =
  'Lekker. Fill in how Nico should reach you below, then send it when you\'re happy.';

const visibleText = (text) => text.replace(MARKERS, '').replace(PARTIAL_MARKER, '').trim();

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

function Chat({ active = true, onShowPrivacy }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [phase, setPhase] = useState('chatting');
  const [notice, setNotice] = useState(null);
  const [consent, setConsent] = useState(false);
  const [openingDone, setOpeningDone] = useState(false);
  const [openingTyping, setOpeningTyping] = useState(false);
  const [replyTyping, setReplyTyping] = useState(false);
  const [offeringHandoff, setOfferingHandoff] = useState(false);
  const [contact, setContact] = useState({ name: '', email: '', phone: '', company: '' });
  const [contactError, setContactError] = useState('');
  const [thanks, setThanks] = useState(null);
  const touchedRef = useRef({ name: false, email: false, phone: false, company: false });
  const nameRef = useRef(null);

  const sessionTokenRef = useRef(null);
  const openingRef = useRef(null);
  const openingStartedRef = useRef(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const canType = phase === 'chatting';
  const userTurns = messages.filter((m) => m.role === 'user').length;
  const showSubmit = phase === 'ready' || phase === 'submitting';
  const showChatInput = canType && !showSubmit;

  const suggestions = suggestionsFor(messages, {
    openingDone,
    busy: isSending || openingTyping || replyTyping,
    canType: showChatInput,
    offeringHandoff,
  });

  useEffect(() => {
    const offered = contactFromMessages(messages);
    setContact((current) => ({
      name: touchedRef.current.name ? current.name : offered.name || current.name,
      email: touchedRef.current.email ? current.email : offered.email || current.email,
      phone: touchedRef.current.phone ? current.phone : offered.phone || current.phone,
      company: touchedRef.current.company ? current.company : offered.company || current.company,
    }));
  }, [messages]);

  useEffect(() => {
    if (active && showSubmit && phase !== 'submitting') nameRef.current?.focus({ preventScroll: true });
  }, [active, showSubmit, phase]);

  useEffect(() => {
    if (!active || !showChatInput || !canType || isSending) return undefined;
    const focusInput = () => inputRef.current?.focus({ preventScroll: true });
    focusInput();
    const frame = requestAnimationFrame(focusInput);
    const timer = setTimeout(focusInput, 50);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [active, canType, isSending, openingDone, showChatInput]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, notice, phase, openingTyping]);

  useEffect(() => {
    if (!active || openingStartedRef.current) return undefined;
    openingStartedRef.current = true;
    const text = pickOpening();
    openingRef.current = text;

    if (prefersReducedMotion()) {
      setMessages([{ role: 'assistant', content: text }]);
      setOpeningDone(true);
      return undefined;
    }

    setOpeningTyping(true);
    setMessages([{ role: 'assistant', content: '' }]);
    let index = 0;
    const timer = setInterval(() => {
      index += 1;
      setMessages([{ role: 'assistant', content: text.slice(0, index) }]);
      if (index >= text.length) {
        clearInterval(timer);
        setOpeningTyping(false);
        setOpeningDone(true);
      }
    }, TYPE_MS);
    return () => clearInterval(timer);
  }, [active]);

  const block = (code) => {
    setPhase('blocked');
    setOfferingHandoff(false);
    setNotice({ text: NOTICES[code] || NOTICES.network, email: true });
  };

  const conversation = () => {
    const opening = openingRef.current;
    if (!opening) return messages;
    if (messages.length === 0) return [{ role: 'assistant', content: opening }];
    if (messages[0].role === 'assistant') {
      return [{ role: 'assistant', content: opening }, ...messages.slice(1)];
    }
    return messages;
  };

  const typeReply = async (history, reply) => {
    if (prefersReducedMotion()) {
      setMessages([...history, { role: 'assistant', content: reply }]);
      return;
    }
    setReplyTyping(true);
    setMessages([...history, { role: 'assistant', content: '' }]);
    for (let index = 1; index <= reply.length; index += 1) {
      setMessages([...history, { role: 'assistant', content: reply.slice(0, index) }]);
      await new Promise((resolve) => setTimeout(resolve, TYPE_MS));
    }
    setMessages([...history, { role: 'assistant', content: reply }]);
    setReplyTyping(false);
  };

  const acceptHandoff = async (choiceText) => {
    const history = [...conversation(), { role: 'user', content: choiceText }];
    setMessages(history);
    setInput('');
    setOfferingHandoff(false);
    setOpeningDone(true);
    await typeReply(history, HANDOFF_CONFIRM);
    setPhase('ready');
  };

  const sendMessage = async (text) => {
    if (!text || isSending || !canType) return;

    const history = [...conversation(), { role: 'user', content: text }];
    setMessages(history);
    setOpeningTyping(false);
    setOpeningDone(true);
    setOfferingHandoff(false);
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
          setMessages(history.slice(0, -1));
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
      }

      const reply = visibleText(raw);
      if (!reply) throw new Error('Empty reply');

      await typeReply(history, reply);
      if (raw.includes('<<END>>')) {
        setPhase('ended');
        setNotice({ text: NOTICES.ended, email: true });
      } else if (raw.includes('<<READY>>')) {
        setOfferingHandoff(false);
        setPhase('ready');
      } else if (raw.includes('<<HANDOFF>>')) {
        setOfferingHandoff(true);
      }
    } catch {
      setMessages(history);
      setReplyTyping(false);
      block('network');
    } finally {
      setIsSending(false);
      setReplyTyping(false);
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    await sendMessage(input.trim());
  };

  const handleSuggestion = async (suggestion) => {
    if (isSending || replyTyping || openingTyping) return;
    if (suggestion.action === 'handoff') {
      await acceptHandoff(suggestion.text);
      return;
    }
    if (suggestion.action === 'continue') {
      await sendMessage(suggestion.text);
      return;
    }
    setInput(suggestion.text);
    inputRef.current?.focus({ preventScroll: true });
  };

  const updateContact = (field) => (event) => {
    touchedRef.current[field] = true;
    setContact((current) => ({ ...current, [field]: event.target.value }));
    setContactError('');
  };

  const handleSubmitBrief = async (event) => {
    event.preventDefault();
    if (phase === 'submitting') return;
    const name = contact.name.trim();
    const email = contact.email.trim();
    const phone = contact.phone.trim();
    if (!name) {
      setContactError(NOTICES.missing_name);
      return;
    }
    if (!isValidEmail(email)) {
      setContactError(NOTICES.missing_email);
      return;
    }
    if (!isValidPhone(phone)) {
      setContactError('Please check the phone number, or leave it blank.');
      return;
    }
    if (!consent) {
      setContactError('Please tick the consent box first.');
      return;
    }

    const previousPhase = phase;
    setPhase('submitting');
    setNotice(null);
    setContactError('');

    try {
      const response = await fetch('/api/submit-brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionToken: sessionTokenRef.current,
          transcript: conversation(),
          consent: true,
          contact: { name, email, phone, company: contact.company.trim() },
          website: honeypot,
        }),
      });
      const data = await response.json().catch(() => ({}));

      if (response.ok || data.code === 'already_submitted') {
        setThanks({ name, email });
        setPhase('done');
        return;
      }
      setPhase(previousPhase === 'ready' ? 'ready' : 'chatting');
      if (data.code === 'missing_email' || data.code === 'missing_name' || data.code === 'invalid_contact') {
        setContactError(NOTICES[data.code]);
        return;
      }
      setContactError(NOTICES[data.code] || NOTICES.send_failed);
    } catch {
      setPhase(previousPhase === 'ready' ? 'ready' : 'chatting');
      setContactError(NOTICES.send_failed);
    }
  };

  const lastMessage = messages[messages.length - 1];
  const showTyping = (isSending && lastMessage?.role === 'user') || (openingTyping && !lastMessage?.content);

  return (
    <div className="chat-container">
      <div className="chat-messages" aria-live="polite">
        {messages.map((msg, i) =>
          msg.content ? (
            <div key={i} className={`chat-message chat-message-${msg.role}`}>
              <div className="chat-message-label">{msg.role === 'user' ? 'You' : 'Interviewer'}</div>
              <div className="chat-message-content">
                {msg.content}
                {(openingTyping && i === 0) || (replyTyping && i === messages.length - 1) ? (
                  <span className="chat-caret" aria-hidden="true" />
                ) : null}
              </div>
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

      {showChatInput && suggestions.length > 0 && (
        <div className="chat-suggestions" role="group" aria-label="Suggested replies">
          {suggestions.map((suggestion, index) => (
            <button
              key={suggestion.label}
              type="button"
              className="chat-suggestion"
              onClick={() => handleSuggestion(suggestion)}
            >
              <span className="chat-suggestion-letter">{String.fromCharCode(65 + index)}</span>
              <span>{suggestion.label}</span>
            </button>
          ))}
        </div>
      )}

      {showChatInput && (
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
            placeholder={
              suggestions.length > 0
                ? 'Or type your reply…'
                : userTurns
                  ? 'Type your reply…'
                  : 'What would you like built?'
            }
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
        <form className="chat-contact" onSubmit={handleSubmitBrief}>
          <p className="chat-contact-title">Where should Nico reply?</p>
          <div className="chat-contact-grid">
            <label>
              Name
              <input
                ref={nameRef}
                name="name"
                autoComplete="name"
                value={contact.name}
                onChange={updateContact('name')}
                disabled={phase === 'submitting'}
                required
              />
            </label>
            <label>
              Email
              <input
                name="email"
                type="email"
                autoComplete="email"
                value={contact.email}
                onChange={updateContact('email')}
                disabled={phase === 'submitting'}
                required
              />
            </label>
            <label>
              Phone <span>(optional)</span>
              <input
                name="phone"
                type="tel"
                autoComplete="tel"
                value={contact.phone}
                onChange={updateContact('phone')}
                disabled={phase === 'submitting'}
              />
            </label>
            <label>
              Company <span>(optional)</span>
              <input
                name="company"
                autoComplete="organization"
                value={contact.company}
                onChange={updateContact('company')}
                disabled={phase === 'submitting'}
              />
            </label>
          </div>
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
          {contactError && (
            <p className="chat-contact-error" role="alert">
              {contactError}
            </p>
          )}
          <button className="chat-submit-brief-btn" type="submit" disabled={phase === 'submitting' || isSending}>
            Send to Nico
          </button>
        </form>
      )}

      {phase === 'done' && thanks && (
        <div className="chat-complete-message" role="status">
          <p>
            Thank you very much, {thanks.name.replace(/[.!?]+$/, '')}. We'll contact you at {thanks.email}.
          </p>
          <p className="chat-complete-note">
            If you don't hear back within a few working days, email {CONTACT_EMAIL}.
          </p>
        </div>
      )}

      {phase === 'submitting' && (
        <div className="chat-sending" role="status" aria-live="assertive">
          <div className="chat-sending-card">
            <span className="chat-sending-spinner" aria-hidden="true" />
            <p>Sending your brief to Nico…</p>
          </div>
        </div>
      )}
    </div>
  );
}

export default Chat;
