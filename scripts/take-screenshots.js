#!/usr/bin/env node
/**
 * Take screenshots of the site for documentation
 * Run with: node scripts/take-screenshots.js
 */

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  console.log('📸 Taking screenshots...\n');

  // Create screenshots directory
  const screenshotsDir = path.join(__dirname, '..', 'screenshots');
  if (!fs.existsSync(screenshotsDir)) {
    fs.mkdirSync(screenshotsDir, { recursive: true });
  }

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 1024 },
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();

  try {
    // Navigate to the page
    console.log('Loading page...');
    await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000); // Wait for animations

    // 1. Hero section
    console.log('Screenshot 1: Hero section');
    await page.screenshot({
      path: path.join(screenshotsDir, '01-hero.png'),
      clip: { x: 0, y: 0, width: 1280, height: 800 },
    });

    // 2. Intro and Work section
    console.log('Screenshot 2: Intro & Work section');
    await page.evaluate(() => window.scrollTo(0, 600));
    await page.waitForTimeout(500);
    await page.screenshot({
      path: path.join(screenshotsDir, '02-intro-work.png'),
      clip: { x: 0, y: 0, width: 1280, height: 1000 },
    });

    // 3. Case studies
    console.log('Screenshot 3: Case studies');
    await page.evaluate(() => window.scrollTo(0, 1400));
    await page.waitForTimeout(500);
    await page.screenshot({
      path: path.join(screenshotsDir, '03-case-studies.png'),
      clip: { x: 0, y: 0, width: 1280, height: 1000 },
    });

    // 4. Services section
    console.log('Screenshot 4: Services section');
    await page.evaluate(() => {
      const servicesSection = document.querySelector('.services-section');
      if (servicesSection) servicesSection.scrollIntoView({ behavior: 'smooth' });
    });
    await page.waitForTimeout(1000);
    await page.screenshot({
      path: path.join(screenshotsDir, '04-services.png'),
      clip: { x: 0, y: 0, width: 1280, height: 900 },
    });

    // 5. Chat section
    console.log('Screenshot 5: Chat section');
    await page.evaluate(() => {
      const chatSection = document.querySelector('.chat-section');
      if (chatSection) chatSection.scrollIntoView({ behavior: 'smooth' });
    });
    await page.waitForTimeout(1000);
    await page.screenshot({
      path: path.join(screenshotsDir, '05-chat.png'),
      clip: { x: 0, y: 0, width: 1280, height: 900 },
    });

    // 6. Full page screenshot
    console.log('Screenshot 6: Full page');
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(500);
    await page.screenshot({
      path: path.join(screenshotsDir, '00-full-page.png'),
      fullPage: true,
    });

    // 7. Mobile view
    console.log('Screenshot 7: Mobile view');
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);
    await page.screenshot({
      path: path.join(screenshotsDir, '06-mobile.png'),
      fullPage: true,
    });

    console.log('\n✅ Screenshots saved to:', screenshotsDir);
    console.log('\nFiles created:');
    console.log('  - 00-full-page.png (full desktop view)');
    console.log('  - 01-hero.png (hero section)');
    console.log('  - 02-intro-work.png (intro & work)');
    console.log('  - 03-case-studies.png (case studies)');
    console.log('  - 04-services.png (services)');
    console.log('  - 05-chat.png (AI chat)');
    console.log('  - 06-mobile.png (mobile view)');
  } catch (error) {
    console.error('Error taking screenshots:', error);
  } finally {
    await browser.close();
  }
})();
