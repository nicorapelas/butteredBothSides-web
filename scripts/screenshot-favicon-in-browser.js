#!/usr/bin/env node
/**
 * Screenshot the main site showing the new favicon
 * Run with: node scripts/screenshot-favicon-in-browser.js
 */

const { chromium } = require('playwright');
const path = require('path');

(async () => {
  console.log('📸 Capturing site with new favicon...\n');

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();

  try {
    console.log('Loading main page...');
    await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);

    // Capture hero with browser chrome visible (shows favicon in tab)
    console.log('Capturing hero section...');
    await page.screenshot({
      path: path.join(__dirname, '..', 'screenshots', '01-hero.png'),
      clip: { x: 0, y: 0, width: 1280, height: 800 },
    });

    console.log('\n✅ Updated hero screenshot with new favicon!');
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await browser.close();
  }
})();
