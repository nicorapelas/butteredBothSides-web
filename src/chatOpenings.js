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
  { label: 'Bookings or orders', text: 'People should be able to book or order in the app.' },
  { label: 'Accounts and logins', text: 'People should have an account they can log into.' },
  { label: 'Updates and content', text: 'It should share updates and content with people.' },
  { label: 'Not sure yet', text: "We're still working out exactly what the app should do." },
];

const PLATFORMS = [
  { label: 'iPhone and Android', text: 'It should work on both iPhone and Android.' },
  { label: 'iPhone only', text: 'It only needs to work on iPhone.' },
  { label: 'Android only', text: 'It only needs to work on Android.' },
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
  if (/\b(mobile|iphone|android)\b/.test(said)) return 'mobile';
  if (/\b(website|web site|web app|site|brochure)\b/.test(said)) return 'website';
  if (/\bapp\b/.test(said)) return 'mobile';
  if (/\b(software|system|platform|internal|tool|dashboard)\b/.test(said)) return 'software';
  return 'general';
}

// The interviewer often acknowledges the last answer, then asks one question.
// Buttons should follow that question, not the acknowledgement.
function latestQuestion(content) {
  const text = String(content).replace(/\s+/g, ' ').trim();
  const sentences = text.split(/(?<=[?.!])\s+/).filter(Boolean);
  for (let index = sentences.length - 1; index >= 0; index -= 1) {
    if (sentences[index].includes('?')) return sentences[index].toLowerCase();
  }
  return (sentences[sentences.length - 1] || text).toLowerCase();
}

function suggestionsForKind(messages) {
  const kind = projectKind(messages);
  if (kind === 'website' || kind === 'shop') return WEBSITE;
  if (kind === 'mobile') return MOBILE;
  if (kind === 'software') return SOFTWARE;
  return STARTERS;
}

// Suggestions fill the input so they can be edited. They follow the latest
// question. An unmatched question shows no buttons, so a wrong reply is never offered.
export function suggestionsFor(messages, { openingDone, busy, canType, offeringHandoff = false }) {
  if (!openingDone || busy || !canType) return [];

  const users = messages.filter((message) => message.role === 'user');
  if (users.length === 0) return STARTERS;

  const last = messages[messages.length - 1];
  if (!last || last.role !== 'assistant') return [];

  const full = last.content.toLowerCase();
  if (offeringHandoff || isHandoffOffer(full)) return HANDOFF;

  const question = latestQuestion(last.content);

  if (asks(question, /\b(your name|email|e-mail|phone|company name)\b/)) return [];
  if (asks(question, /\b(budget|rand|afford|invest|spend)\b/)) return BUDGET;
  if (asks(question, /\b(timeline|deadline|how soon|by when|how quickly|time ?frame|when (?:would|do|should|can))\b/)) {
    return TIMELINE;
  }
  if (asks(question, /\b(features?|must-?haves?|must have|most important)\b/)) return FEATURES;
  if (asks(question, /\b(platforms?|iphones?|android|phones?|devices?|ios|app store|play store)\b/)) {
    return PLATFORMS;
  }
  if (asks(question, /\b(already|existing|exists|in place|currently|right now|at the moment|today|what do you use)\b/)) {
    return CURRENT;
  }
  if (asks(question, /\b(?:who's|who(?:\s+is|\s+are|\s+will|\s+uses|\s+for)?|for whom|users|audience|aimed at|is (?:it|this|that) for)\b/)) {
    return AUDIENCE;
  }
  if (
    asks(
      question,
      /\b(what (?:should|would|do you|are you|are we|kind|sort|you (?:want|need))|which (?:kind|type)|kind of|type of|help people|looking to build|have in mind|hoping to|want(?:ed)? (?:to be )?built|like (?:us )?to build)\b/
    )
  ) {
    return suggestionsForKind(messages);
  }

  return [];
}
