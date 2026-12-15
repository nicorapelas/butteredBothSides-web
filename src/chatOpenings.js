// Scripted openings, played locally so the first greeting costs no API credits.
export const OPENINGS = [
  "Hey there. I'm here to learn about your project. Tell me what you're looking to build, and I'll ask a few questions so Nico (the founder) can follow up.",
  "Hi, good to meet you. Tell me a little about what you'd like built, and I'll help shape it into a brief.",
  "Hello. Whether it's a website, an app or something more involved, start with what you have in mind.",
  "Welcome. I'd like to understand the project in your own words. What are you hoping to build?",
  "Hi there. Share the idea, even if it's still rough, and I'll ask one question at a time from there.",
  "Good to have you here. What would you like Buttered Both Sides to help you build?",
  "Hey. Tell me what you're looking to build, and I'll gather the details Nico (the founder) needs to follow up.",
];

export function pickOpening(random = Math.random) {
  const index = Math.min(OPENINGS.length - 1, Math.floor(random() * OPENINGS.length));
  return OPENINGS[index];
}

const STARTERS = [
  { label: 'A website', text: "I'd like a website built." },
  { label: 'A mobile app', text: "I'd like a mobile application built." },
  { label: 'Business software', text: 'I need custom business software.' },
  { label: 'Something more complex', text: 'I have a more complex piece of software in mind.' },
];

export const HANDOFF = [
  {
    label: 'Yes, pass this to Nico (founder)',
    text: 'Yes, please pass this to Nico (founder) so he can follow up.',
    action: 'handoff',
  },
  {
    label: "No, let's keep chatting",
    text: "No, let's keep chatting for a bit.",
    action: 'continue',
  },
];

const asks = (text, pattern) => pattern.test(text);

export function isHandoffOffer(text) {
  return asks(
    String(text).toLowerCase(),
    /\b(pass (it|this) to nico|nico \(founder\)|shall i pass|follow up|keep chatting|keep going|decent picture)\b/
  );
}

// Buttons are only the opening choices, then the pass-to-Nico pair.
// Every other question waits for a typed reply.
export function suggestionsFor(messages, { openingDone, busy, canType, offeringHandoff = false }) {
  if (!openingDone || busy || !canType) return [];

  const users = messages.filter((message) => message.role === 'user');
  if (users.length === 0) return STARTERS;

  const last = messages[messages.length - 1];
  if (!last || last.role !== 'assistant') return [];
  if (offeringHandoff || isHandoffOffer(last.content)) return HANDOFF;

  return [];
}
