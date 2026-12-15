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

const WEBSITE = [
  { label: 'A brochure site', text: "It's a brochure site, mostly to present the business." },
  { label: 'An online shop', text: "It's an online shop, so people can buy from us." },
  { label: 'More about the business', text: 'It should tell people more about the business.' },
  { label: 'A redesign', text: "We already have a site and we'd like it redesigned." },
];

const MOBILE = [
  { label: 'For our customers', text: 'The app is mainly for our customers.' },
  { label: 'For our staff', text: 'The app is mainly for our staff.' },
  { label: 'iPhone and Android', text: 'It should work on both iPhone and Android.' },
  { label: 'Not sure on platforms', text: "We're not sure yet which phones it needs to support." },
];

const SOFTWARE = [
  { label: 'Replace spreadsheets', text: 'It should replace the spreadsheets we use today.' },
  { label: 'Bookings', text: 'We need bookings and scheduling.' },
  { label: 'Stock and orders', text: 'We need to track stock and orders.' },
  { label: 'An internal tool', text: 'It would be an internal tool for the team.' },
];

const AUDIENCE = [
  { label: 'Our customers', text: "It's for our customers." },
  { label: 'Our staff', text: "It's for our staff." },
  { label: 'The public', text: "It's for the public." },
  { label: 'A small team', text: "It's for a small team." },
];

const CURRENT = [
  { label: 'Starting fresh', text: "Nothing yet, we're starting fresh." },
  { label: 'Spreadsheets', text: 'We use spreadsheets at the moment.' },
  { label: 'An existing website', text: 'We already have a website.' },
  { label: 'A manual process', text: 'We handle this with a manual process today.' },
];

const FEATURES = [
  { label: 'Works on phones', text: 'It needs to work well on phones.' },
  { label: 'Online payments', text: 'We need to take payments online.' },
  { label: 'Staff logins', text: 'Staff need to be able to log in.' },
  { label: "I'll describe them", text: 'The must-haves are ' },
];

const TIMELINE = [
  { label: 'As soon as we can', text: "We'd like to start as soon as we can." },
  { label: 'In the next few months', text: 'Sometime in the next few months.' },
  { label: 'No fixed deadline', text: "There's no fixed deadline." },
  { label: 'Before a set date', text: 'We need it before ' },
];

const BUDGET = [
  { label: 'Under R50k', text: 'Our budget is under R50k.' },
  { label: 'R50k – R150k', text: 'Our budget is around R50k to R150k.' },
  { label: 'R150k – R350k', text: 'Our budget is around R150k to R350k.' },
  { label: 'Not sure yet', text: "We're not sure of the budget yet." },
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

function projectKind(messages) {
  const said = messages
    .filter((message) => message.role === 'user')
    .map((message) => message.content)
    .join(' ')
    .toLowerCase();
  if (/\b(shop|store|e-?commerce|woocommerce|sell online)\b/.test(said)) return 'shop';
  if (/\b(mobile|iphone|android|app)\b/.test(said)) return 'mobile';
  if (/\b(website|web site|site|brochure)\b/.test(said)) return 'website';
  if (/\b(software|system|platform|internal|tool|dashboard)\b/.test(said)) return 'software';
  return 'general';
}

// Suggestions fill the input so they can be edited. They follow the latest
// question, and stay hidden when a free answer such as a name or email is needed.
export function suggestionsFor(messages, { openingDone, busy, canType, offeringHandoff = false }) {
  if (!openingDone || busy || !canType) return [];

  const users = messages.filter((message) => message.role === 'user');
  if (users.length === 0) return STARTERS;

  const last = messages[messages.length - 1];
  if (!last || last.role !== 'assistant') return [];
  const question = last.content.toLowerCase();

  if (offeringHandoff || isHandoffOffer(question)) return HANDOFF;

  if (asks(question, /\b(name|email|e-mail|phone|company|contact)\b/)) return [];
  if (asks(question, /\b(budget|rand|afford|invest)\b/)) return BUDGET;
  if (asks(question, /\b(timeline|deadline|when would|how soon|by when)\b/)) return TIMELINE;
  if (asks(question, /\b(feature|must-have|must have|important)\b/)) return FEATURES;
  if (asks(question, /\b(exist|today|currently|at the moment|already have|right now)\b/)) return CURRENT;
  if (asks(question, /\b(who|for whom|users|audience)\b/)) return AUDIENCE;

  if (users.length > 2) return [];
  const kind = projectKind(messages);
  if (kind === 'website' || kind === 'shop') return WEBSITE;
  if (kind === 'mobile') return MOBILE;
  if (kind === 'software') return SOFTWARE;
  return STARTERS;
}
