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

test('later questions wait for a typed reply', () => {
  const prior = [
    { role: 'assistant', content: OPENINGS[0] },
    { role: 'user', content: "I'd like a mobile application built." },
    { role: 'assistant', content: 'Who is this for?' },
    { role: 'user', content: "It's for the public." },
  ];
  const labels = (question) =>
    suggestionsFor([...prior, { role: 'assistant', content: question }], ready).map((item) => item.label);

  expect(labels('Nice. What should the site help people do?')).toEqual([]);
  expect(labels('Do you have a budget range in mind?')).toEqual([]);
  expect(labels('Who is this for?')).toEqual([]);
  expect(labels('Got it, a public-facing mobile app. What problem or task should it solve for users?')).toEqual([]);
  expect(
    labels('Got it, aimed at the public. Is there anything already in place, like a website or existing process?')
  ).toEqual([]);
});

test('a soft handoff offer still shows yes or continue', () => {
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
