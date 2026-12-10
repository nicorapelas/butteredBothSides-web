#!/usr/bin/env node
/**
 * Take screenshots of the icon showcase
 * Run with: node scripts/screenshot-icons.js
 */

const { chromium } = require('playwright');
const path = require('path');

(async () => {
  console.log('📸 Capturing icon showcase screenshots...\n');

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 1800 },
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();

  try {
    console.log('Loading icon showcase page...');
    await page.goto('http://localhost:3000/icon-showcase.html', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);

    console.log('Capturing full showcase...');
    await page.screenshot({
      path: path.join(__dirname, '..', 'screenshots', 'icon-showcase.png'),
      fullPage: true,
    });

    console.log('Capturing just the icons grid...');
    const iconGrid = await page.locator('.icon-grid').boundingBox();
    if (iconGrid) {
      await page.screenshot({
        path: path.join(__dirname, '..', 'screenshots', 'icons-grid.png'),
        clip: iconGrid,
      });
    }

    console.log('Capturing OG image preview...');
    const ogPreview = await page.locator('.og-preview').boundingBox();
    if (ogPreview) {
      await page.screenshot({
        path: path.join(__dirname, '..', 'screenshots', 'og-image-preview.png'),
        clip: ogPreview,
      });
    }

    console.log('\n✅ Icon screenshots saved!');
    console.log('  - screenshots/icon-showcase.png');
    console.log('  - screenshots/icons-grid.png');
    console.log('  - screenshots/og-image-preview.png');
  } catch (error) {
    console.error('Error taking screenshots:', error);
  } finally {
    await browser.close();
  }
})();
