#!/usr/bin/env node
/**
 * Standalone test script for HMAC signature generation
 * Run with: node scripts/test-signature.js
 */

const crypto = require('crypto');

console.log('🔐 Testing HMAC-SHA256 Signature Generation\n');

// Test 1: Generate signature
const testPayload = JSON.stringify({
  contact: {
    name: 'Test User',
    email: 'test@example.com',
  },
  projectSummary: 'Test project',
  submittedAt: new Date().toISOString(),
});

const testSecret = 'test-webhook-secret-key';

const signature = crypto
  .createHmac('sha256', testSecret)
  .update(testPayload)
  .digest('hex');

console.log('✅ Test 1: Signature Generation');
console.log('Payload:', testPayload);
console.log('Secret:', testSecret);
console.log('Signature:', signature);
console.log('Header format:', `sha256=${signature}\n`);

// Test 2: Verify signature
const receivedSignature = `sha256=${signature}`;
const expectedSignature = `sha256=${crypto
  .createHmac('sha256', testSecret)
  .update(testPayload)
  .digest('hex')}`;

const isValid = crypto.timingSafeEqual(
  Buffer.from(receivedSignature),
  Buffer.from(expectedSignature)
);

console.log('✅ Test 2: Signature Verification');
console.log('Received:', receivedSignature);
console.log('Expected:', expectedSignature);
console.log('Valid:', isValid ? '✓ PASS' : '✗ FAIL\n');

// Test 3: Different payload produces different signature
const differentPayload = JSON.stringify({ different: 'data' });
const differentSignature = crypto
  .createHmac('sha256', testSecret)
  .update(differentPayload)
  .digest('hex');

console.log('✅ Test 3: Different Payload');
console.log('Original signature:', signature.substring(0, 16) + '...');
console.log('Different signature:', differentSignature.substring(0, 16) + '...');
console.log('Signatures differ:', signature !== differentSignature ? '✓ PASS' : '✗ FAIL\n');

// Test 4: Email validation
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const validEmails = [
  'test@example.com',
  'user+tag@domain.co.za',
  'name.surname@company.org',
];
const invalidEmails = ['notanemail', '@example.com', 'user@', 'user @example.com'];

console.log('✅ Test 4: Email Validation');
validEmails.forEach((email) => {
  const valid = emailRegex.test(email);
  console.log(`  ${email}: ${valid ? '✓ VALID' : '✗ INVALID'}`);
});
invalidEmails.forEach((email) => {
  const valid = emailRegex.test(email);
  console.log(`  ${email}: ${valid ? '✗ SHOULD BE INVALID' : '✓ CORRECTLY REJECTED'}`);
});

// Test 5: Message length validation
console.log('\n✅ Test 5: Message Length Validation');
const shortMessage = 'This is a valid message';
const longMessage = 'x'.repeat(2001);
console.log(`  Short message (${shortMessage.length} chars): ${shortMessage.length <= 2000 ? '✓ PASS' : '✗ FAIL'}`);
console.log(`  Long message (${longMessage.length} chars): ${longMessage.length > 2000 ? '✓ CORRECTLY REJECTED' : '✗ FAIL'}`);

// Test 6: Turn limit validation
console.log('\n✅ Test 6: Turn Limit Validation');
const messages = [
  { role: 'user', content: 'Hello' },
  { role: 'assistant', content: 'Hi' },
  { role: 'user', content: 'Question' },
  { role: 'assistant', content: 'Answer' },
  { role: 'user', content: 'Thanks' },
];
const userMessages = messages.filter((m) => m.role === 'user');
console.log(`  User messages: ${userMessages.length}`);
console.log(`  Within limit (≤15): ${userMessages.length <= 15 ? '✓ PASS' : '✗ FAIL'}`);

console.log('\n🎉 All tests completed!\n');
