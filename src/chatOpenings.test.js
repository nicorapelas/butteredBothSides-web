import { HANDOFF, OPENINGS, isHandoffOffer, pickOpening, suggestionsFor } from './chatOpenings';

const ready = { openingDone: true, busy: false, canType: true };

test('openings are a fixed list and the picker stays inside it', () => {
  expect(OPENINGS.length).toBeGreaterThanOrEqual(6);
  expect(OPENINGS).toContain(pickOpening(() => 0));
  expect(OPENINGS).toContain(pickOpening(() => 0.999));
});

test('starter suggestions appear once the opening has finished', () => {
  expect(suggestionsFor([], { ...ready, openingDone: false })).toEqual([]);
  const labels = suggestionsFor([], ready).map((item) => item.label);
  expect(labels).toEqual(['A website', 'A mobile app', 'Business software', 'Something more complex']);
});

test('a website answer gets website follow-ups', () => {
  const messages = [
    { role: 'assistant', content: OPENINGS[0] },
    { role: 'user', content: "I'd like a website built." },
    { role: 'assistant', content: 'Nice. What should the site help people do?' },
  ];
  expect(suggestionsFor(messages, ready).map((item) => item.label)).toContain('An online shop');
});

test('budget questions offer bands, and a soft handoff offer shows yes or continue', () => {
  const budget = [
    { role: 'user', content: 'A website' },
    { role: 'assistant', content: 'Do you have a budget range in mind?' },
  ];
  expect(suggestionsFor(budget, ready).map((item) => item.label)).toContain('Not sure yet');

  const handoff = [
    { role: 'user', content: 'A website for our bakery' },
    {
      role: 'assistant',
      content:
        "I've got a decent picture of this. Shall I pass it to Nico (the founder) so he can follow up, or shall we keep chatting for a bit?",
    },
  ];
  expect(isHandoffOffer(handoff[1].content)).toBe(true);
  expect(suggestionsFor(handoff, ready)).toEqual(HANDOFF);
  expect(suggestionsFor(handoff, { ...ready, offeringHandoff: true }).map((item) => item.action)).toEqual([
    'handoff',
    'continue',
  ]);
});

test('an existing-setup question offers what is in place, even after a mobile app was chosen', () => {
  const messages = [
    { role: 'assistant', content: OPENINGS[0] },
    { role: 'user', content: "I'd like a mobile application built." },
    { role: 'assistant', content: 'Who is this for?' },
    { role: 'user', content: "It's for the public." },
    {
      role: 'assistant',
      content:
        'Got it, aimed at the public. Is there anything already in place, like a website or existing process?',
    },
  ];
  expect(suggestionsFor(messages, ready).map((item) => item.label)).toEqual([
    'Starting fresh',
    'Spreadsheets',
    'An existing website',
    'A manual process',
  ]);
});

test('audience, platforms and app purpose each stay on their own question', () => {
  const prior = [
    { role: 'assistant', content: OPENINGS[0] },
    { role: 'user', content: "I'd like a mobile application built." },
  ];
  const labels = (question) =>
    suggestionsFor([...prior, { role: 'assistant', content: question }], ready).map((item) => item.label);

  expect(labels('Who is this for?')).toEqual(['Our customers', 'Our staff', 'The public', 'A small team']);
  expect(labels('Should it run on iPhone, Android, or both?')).toEqual([
    'iPhone and Android',
    'iPhone only',
    'Android only',
    'Not sure on platforms',
  ]);
  expect(labels('What should the app help people do?')).toEqual([
    'Bookings or orders',
    'Accounts and logins',
    'Updates and content',
    'Not sure yet',
  ]);
  expect(labels('Could you tell me a bit more about the idea?')).toEqual([]);
});

test('a budget question that says already still offers budget bands', () => {
  const messages = [
    { role: 'user', content: "I'd like a mobile application built." },
    { role: 'assistant', content: 'Do you already have a budget in mind?' },
  ];
  expect(suggestionsFor(messages, ready).map((item) => item.label)).toContain('Under R50k');
});
