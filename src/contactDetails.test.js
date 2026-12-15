import { contactFromMessages, isValidEmail, isValidPhone } from './contactDetails';

test('picks up contact details the visitor typed', () => {
  const found = contactFromMessages([
    { role: 'user', content: "I'd like a website built." },
    { role: 'assistant', content: 'What is your name?' },
    { role: 'user', content: "My name is Thandi Mokoena, thandi@example.co.za, 082 555 0142. Company is Mokoena Hardware." },
  ]);
  expect(found).toEqual({
    name: 'Thandi Mokoena',
    email: 'thandi@example.co.za',
    phone: '082 555 0142',
    company: 'Mokoena Hardware',
  });
});

test('leaves fields empty when the visitor has not offered them', () => {
  expect(contactFromMessages([{ role: 'user', content: "I'm looking for a booking site." }])).toEqual({
    name: '',
    email: '',
    phone: '',
    company: '',
  });
});

test('checks email and optional phone', () => {
  expect(isValidEmail('thandi@example.co.za')).toBe(true);
  expect(isValidEmail('not-an-email')).toBe(false);
  expect(isValidPhone('')).toBe(true);
  expect(isValidPhone('082 555 0142')).toBe(true);
  expect(isValidPhone('12')).toBe(false);
});
