import { OPENINGS, pickOpening, suggestionsFor } from './chatOpenings';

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

test('name and email questions hide suggestions, and budget questions offer bands', () => {
  const base = [
    { role: 'user', content: 'A website' },
    { role: 'assistant', content: 'What is your name and email address?' },
  ];
  expect(suggestionsFor(base, ready)).toEqual([]);

  const budget = [
    { role: 'user', content: 'A website' },
    { role: 'assistant', content: 'Do you have a budget range in mind?' },
  ];
  expect(suggestionsFor(budget, ready).map((item) => item.label)).toContain('Not sure yet');
});
