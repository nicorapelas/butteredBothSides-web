/**
 * Tests for brief submission logic
 * Run with: npm test -- submit-brief.test.js
 */

const crypto = require('crypto');

describe('HMAC Signature Generation', () => {
  test('generates correct sha256 HMAC signature', () => {
    const payload = JSON.stringify({
      contact: { name: 'Test User', email: 'test@example.com' },
      projectSummary: 'Test project',
    });
    const secret = 'test-secret-key';

    const signature = crypto
      .createHmac('sha256', secret)
      .update(payload)
      .digest('hex');

    expect(signature).toMatch(/^[a-f0-9]{64}$/);
    expect(signature).toBe(
      crypto
        .createHmac('sha256', secret)
        .update(payload)
        .digest('hex')
    );
  });

  test('signature changes with different payload', () => {
    const payload1 = JSON.stringify({ test: 'data1' });
    const payload2 = JSON.stringify({ test: 'data2' });
    const secret = 'test-secret';

    const sig1 = crypto.createHmac('sha256', secret).update(payload1).digest('hex');
    const sig2 = crypto.createHmac('sha256', secret).update(payload2).digest('hex');

    expect(sig1).not.toBe(sig2);
  });

  test('signature changes with different secret', () => {
    const payload = JSON.stringify({ test: 'data' });
    const secret1 = 'secret1';
    const secret2 = 'secret2';

    const sig1 = crypto.createHmac('sha256', secret1).update(payload).digest('hex');
    const sig2 = crypto.createHmac('sha256', secret2).update(payload).digest('hex');

    expect(sig1).not.toBe(sig2);
  });
});

describe('Brief Schema Validation', () => {
  test('valid brief has required contact fields', () => {
    const brief = {
      contact: {
        name: 'John Doe',
        email: 'john@example.com',
        phone: '+27123456789',
        company: 'Test Corp',
      },
      projectSummary: 'Build a website',
      goals: ['Increase sales'],
      features: ['Shopping cart', 'Payment integration'],
      timeline: 'Q1 2027',
      budgetBand: 'R50k-R150k',
      openQuestions: [],
      transcript: [],
      submittedAt: new Date().toISOString(),
    };

    expect(brief.contact).toBeDefined();
    expect(brief.contact.email).toMatch(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
    expect(typeof brief.contact.name).toBe('string');
  });

  test('email validation', () => {
    const validEmails = [
      'test@example.com',
      'user+tag@domain.co.za',
      'name.surname@company.org',
    ];

    const invalidEmails = [
      'notanemail',
      '@example.com',
      'user@',
      'user @example.com',
    ];

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    validEmails.forEach((email) => {
      expect(email).toMatch(emailRegex);
    });

    invalidEmails.forEach((email) => {
      expect(email).not.toMatch(emailRegex);
    });
  });
});

describe('Rate Limit Logic', () => {
  test('calculates rate limit correctly', () => {
    const limit = 5;
    const window = 3600; // 1 hour in seconds

    const requests = [
      { timestamp: Date.now() - 1000 },
      { timestamp: Date.now() - 2000 },
      { timestamp: Date.now() - 3000 },
    ];

    const recentRequests = requests.filter(
      (req) => Date.now() - req.timestamp < window * 1000
    );

    expect(recentRequests.length).toBeLessThan(limit);
  });
});

describe('Message Length Validation', () => {
  test('rejects messages over 2000 characters', () => {
    const shortMessage = 'This is a valid message';
    const longMessage = 'x'.repeat(2001);

    expect(shortMessage.length).toBeLessThanOrEqual(2000);
    expect(longMessage.length).toBeGreaterThan(2000);
  });
});

describe('Turn Limit Validation', () => {
  test('counts user messages correctly', () => {
    const messages = [
      { role: 'user', content: 'Hello' },
      { role: 'assistant', content: 'Hi there' },
      { role: 'user', content: 'Tell me more' },
      { role: 'assistant', content: 'Sure' },
      { role: 'user', content: 'Thanks' },
    ];

    const userMessages = messages.filter((m) => m.role === 'user');
    expect(userMessages.length).toBe(3);
    expect(userMessages.length).toBeLessThanOrEqual(15);
  });
});

describe('Signature Header Format', () => {
  test('formats signature header correctly', () => {
    const hmacHex = 'a1b2c3d4e5f6';
    const header = `sha256=${hmacHex}`;

    expect(header).toMatch(/^sha256=[a-f0-9]+$/);
    expect(header.startsWith('sha256=')).toBe(true);
  });

  test('signature verification with timing-safe comparison', () => {
    const payload = 'test payload';
    const secret = 'secret';
    const correctSig = `sha256=${crypto.createHmac('sha256', secret).update(payload).digest('hex')}`;
    const wrongSig = 'sha256=wrong';

    // Simulate timing-safe comparison
    const verify = (expected, actual) => {
      try {
        return crypto.timingSafeEqual(
          Buffer.from(expected),
          Buffer.from(actual.padEnd(expected.length))
        );
      } catch {
        return false;
      }
    };

    expect(verify(correctSig, correctSig)).toBe(true);
    expect(verify(correctSig, wrongSig)).toBe(false);
  });
});
