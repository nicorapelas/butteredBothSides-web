const EMAIL = /[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[a-z]{2,}/i;
const PHONE = /(?:\+?\d[\d\s().-]{7,}\d)/;
const NAME = /\b(?:my name is|i am|i'm|this is)\s+([A-Za-z][A-Za-z'’-]+(?:\s+[A-Za-z][A-Za-z'’-]+){0,3})/i;
const COMPANY = /\b(?:company is|company's|from|at)\s+([A-Z][\w&'’.-]*(?:\s+[A-Z][\w&'’.-]*){0,4})/i;

const STOP_NAME = /^(looking|trying|hoping|interested|building|working)$/i;

export function contactFromMessages(messages) {
  const found = { name: '', email: '', phone: '', company: '' };
  for (const message of messages) {
    if (message.role !== 'user' || !message.content) continue;
    const text = message.content;

    const email = text.match(EMAIL);
    if (email) found.email = email[0];

    const phone = text.match(PHONE);
    if (phone && phone[0].replace(/\D/g, '').length >= 9) found.phone = phone[0].trim();

    const name = text.match(NAME);
    if (name && !STOP_NAME.test(name[1].split(/\s+/)[0])) {
      found.name = name[1].replace(/[.,;:!?]+$/, '').trim();
    }

    const company = text.match(COMPANY);
    if (company) found.company = company[1].replace(/[.,;:!?]+$/, '').trim();
  }
  return found;
}

export function isValidEmail(value) {
  return EMAIL.test(String(value).trim()) && String(value).trim().length <= 254;
}

export function isValidPhone(value) {
  const trimmed = String(value).trim();
  if (!trimmed) return true;
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15 && /^[+()\d\s.-]+$/.test(trimmed);
}
