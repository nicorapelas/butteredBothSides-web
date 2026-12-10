#!/usr/bin/env node
/**
 * Convert SVG icons to PNG using Playwright
 * Run with: node scripts/generate-png-icons.js
 */

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const publicDir = path.join(__dirname, '..', 'public');

async function svgToPng(svgPath, outputPath, width, height) {
  const svgContent = fs.readFileSync(svgPath, 'utf-8');
  const dataUrl = `data:image/svg+xml;base64,${Buffer.from(svgContent).toString('base64')}`;
  
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: 1,
  });
  
  await page.goto(`data:text/html,
    <html>
      <body style="margin:0;padding:0;overflow:hidden;">
        <img src="${dataUrl}" style="width:${width}px;height:${height}px;display:block;">
      </body>
    </html>
  `);
  
  await page.waitForTimeout(500);
  await page.screenshot({ path: outputPath, omitBackground: false });
  await browser.close();
}

async function generateIcons() {
  console.log('🎨 Generating PNG icons from SVGs...\n');

  // 1. Generate logo192.png and logo512.png from icon.svg
  console.log('Generating logo192.png...');
  await svgToPng(
    path.join(publicDir, 'icon.svg'),
    path.join(publicDir, 'logo192.png'),
    192,
    192
  );

  console.log('Generating logo512.png...');
  await svgToPng(
    path.join(publicDir, 'icon.svg'),
    path.join(publicDir, 'logo512.png'),
    512,
    512
  );

  // 2. Generate apple-touch-icon.png (180x180)
  console.log('Generating apple-touch-icon.png...');
  await svgToPng(
    path.join(publicDir, 'icon.svg'),
    path.join(publicDir, 'apple-touch-icon.png'),
    180,
    180
  );

  // 3. Generate favicon sizes from favicon.svg
  console.log('Generating favicon-16x16.png...');
  await svgToPng(
    path.join(publicDir, 'favicon.svg'),
    path.join(publicDir, 'favicon-16x16.png'),
    16,
    16
  );

  console.log('Generating favicon-32x32.png...');
  await svgToPng(
    path.join(publicDir, 'favicon.svg'),
    path.join(publicDir, 'favicon-32x32.png'),
    32,
    32
  );

  console.log('Generating favicon-48x48.png...');
  await svgToPng(
    path.join(publicDir, 'favicon.svg'),
    path.join(publicDir, 'favicon-48x48.png'),
    48,
    48
  );

  // 4. Generate OG image
  console.log('Generating og-image.png (1200x630)...');
  await svgToPng(
    path.join(publicDir, 'og-image.svg'),
    path.join(publicDir, 'og-image.png'),
    1200,
    630
  );

  console.log('\n✅ All PNG icons generated successfully!');
  console.log('\nGenerated files:');
  console.log('  - logo192.png');
  console.log('  - logo512.png');
  console.log('  - apple-touch-icon.png');
  console.log('  - favicon-16x16.png');
  console.log('  - favicon-32x32.png');
  console.log('  - favicon-48x48.png');
  console.log('  - og-image.png');
  console.log('\nNext: Run generate-favicon-ico.js to create favicon.ico');
}

generateIcons().catch(console.error);
