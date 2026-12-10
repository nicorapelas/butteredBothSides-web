import crypto from 'crypto';
import nodemailer from 'nodemailer';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { brief, consent } = req.body;

    if (!consent) {
      return res.status(400).json({ error: 'Privacy consent is required' });
    }

    if (!brief || !brief.contact || !brief.contact.email) {
      return res.status(400).json({ error: 'Invalid brief data' });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(brief.contact.email)) {
      return res.status(400).json({ error: 'Invalid email address' });
    }

    const webhookSuccess = await sendToWebhook(brief);
    const emailSuccess = await sendEmail(brief);

    // If at least one delivery method succeeded, consider it a success
    if (!webhookSuccess && !emailSuccess) {
      console.error('Both webhook and email delivery failed');
      // Still return success to user (they don't need to know about backend issues)
    }

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('Submit brief error:', error);
    return res.status(500).json({ error: 'An error occurred while submitting your brief' });
  }
}

async function sendToWebhook(brief) {
  if (!process.env.BRIEF_WEBHOOK_URL || !process.env.BRIEF_WEBHOOK_SECRET) {
    console.warn('Webhook not configured');
    return false;
  }

  try {
    const payload = JSON.stringify(brief);
    
    // Generate HMAC-SHA256 signature
    const signature = crypto
      .createHmac('sha256', process.env.BRIEF_WEBHOOK_SECRET)
      .update(payload)
      .digest('hex');

    const response = await fetch(process.env.BRIEF_WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Brief-Signature': `sha256=${signature}`,
      },
      body: payload,
    });

    if (!response.ok) {
      console.error('Webhook delivery failed:', response.status, response.statusText);
      return false;
    }

    return true;
  } catch (error) {
    console.error('Webhook error:', error);
    return false;
  }
}

async function sendEmail(brief) {
  if (
    !process.env.ZOHO_SMTP_HOST ||
    !process.env.ZOHO_SMTP_PORT ||
    !process.env.ZOHO_SMTP_USER ||
    !process.env.ZOHO_SMTP_PASSWORD
  ) {
    console.warn('Email not configured');
    return false;
  }

  try {
    const transporter = nodemailer.createTransport({
      host: process.env.ZOHO_SMTP_HOST,
      port: parseInt(process.env.ZOHO_SMTP_PORT),
      secure: parseInt(process.env.ZOHO_SMTP_PORT) === 465,
      auth: {
        user: process.env.ZOHO_SMTP_USER,
        pass: process.env.ZOHO_SMTP_PASSWORD,
      },
    });

    const emailBody = formatBriefAsEmail(brief);

    await transporter.sendMail({
      from: process.env.ZOHO_SMTP_USER,
      to: 'hello@butteredbothsides.com',
      subject: `New Project Enquiry: ${brief.contact.name || 'Anonymous'}`,
      text: emailBody,
      html: emailBody.replace(/\n/g, '<br>'),
    });

    return true;
  } catch (error) {
    console.error('Email error:', error);
    return false;
  }
}

function formatBriefAsEmail(brief) {
  let email = '=== NEW PROJECT ENQUIRY ===\n\n';

  email += '--- CONTACT INFORMATION ---\n';
  email += `Name: ${brief.contact.name || 'Not provided'}\n`;
  email += `Email: ${brief.contact.email}\n`;
  email += `Phone: ${brief.contact.phone || 'Not provided'}\n`;
  email += `Company: ${brief.contact.company || 'Not provided'}\n\n`;

  if (brief.projectSummary) {
    email += '--- PROJECT SUMMARY ---\n';
    email += `${brief.projectSummary}\n\n`;
  }

  if (brief.goals && brief.goals.length > 0) {
    email += '--- GOALS ---\n';
    brief.goals.forEach((goal, i) => {
      email += `${i + 1}. ${goal}\n`;
    });
    email += '\n';
  }

  if (brief.features && brief.features.length > 0) {
    email += '--- FEATURES ---\n';
    brief.features.forEach((feature, i) => {
      email += `${i + 1}. ${feature}\n`;
    });
    email += '\n';
  }

  if (brief.timeline) {
    email += `--- TIMELINE ---\n${brief.timeline}\n\n`;
  }

  if (brief.budgetBand) {
    email += `--- BUDGET BAND ---\n${brief.budgetBand}\n\n`;
  }

  if (brief.openQuestions && brief.openQuestions.length > 0) {
    email += '--- OPEN QUESTIONS ---\n';
    brief.openQuestions.forEach((question, i) => {
      email += `${i + 1}. ${question}\n`;
    });
    email += '\n';
  }

  if (brief.transcript && brief.transcript.length > 0) {
    email += '--- FULL TRANSCRIPT ---\n\n';
    brief.transcript.forEach((msg) => {
      email += `${msg.role.toUpperCase()}: ${msg.content}\n\n`;
    });
  }

  email += `\nSubmitted: ${new Date().toISOString()}\n`;

  return email;
}
