#!/usr/bin/env node
/**
 * Create a visual test showing the favicon at actual sizes
 * Save to artifacts for user review (not committed)
 */

const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

(async () => {
  console.log('📸 Creating favicon visual test at actual sizes...\n');

  const artifactsDir = '/opt/cursor/artifacts';
  if (!fs.existsSync(artifactsDir)) {
    fs.mkdirSync(artifactsDir, { recursive: true });
  }

  const browser = await chromium.launch({ headless: true });
  
  // Test on both light and dark backgrounds
  for (const theme of ['light', 'dark']) {
    const bgColor = theme === 'light' ? '#f5f5f5' : '#1a1a1f';
    const textColor = theme === 'light' ? '#333' : '#e8e8f0';
    
    const context = await browser.newContext({
      viewport: { width: 800, height: 400 },
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();

    const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body {
          margin: 0;
          padding: 40px;
          background: ${bgColor};
          font-family: 'JetBrains Mono', monospace;
          color: ${textColor};
        }
        h1 {
          font-size: 18px;
          margin-bottom: 30px;
        }
        .favicon-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 40px;
          max-width: 700px;
        }
        .favicon-box {
          text-align: center;
        }
        .favicon-container {
          background: ${theme === 'light' ? '#fff' : '#0a0a0f'};
          border: 1px solid ${theme === 'light' ? '#ddd' : '#333'};
          padding: 20px;
          border-radius: 8px;
          margin-bottom: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: 80px;
        }
        .favicon-label {
          font-size: 12px;
          color: ${theme === 'light' ? '#666' : '#888'};
        }
        img {
          image-rendering: auto;
        }
        .note {
          margin-top: 30px;
          font-size: 11px;
          color: ${theme === 'light' ? '#999' : '#555'};
        }
      </style>
    </head>
    <body>
      <h1>Buttered Both Sides Favicon - ${theme === 'light' ? 'Light' : 'Dark'} Tab Bar</h1>
      <div class="favicon-grid">
        <div class="favicon-box">
          <div class="favicon-container">
            <img src="http://localhost:3000/favicon-16x16.png" width="16" height="16" alt="16x16">
          </div>
          <div class="favicon-label">16×16 (actual size)</div>
        </div>
        <div class="favicon-box">
          <div class="favicon-container">
            <img src="http://localhost:3000/favicon-32x32.png" width="32" height="32" alt="32x32">
          </div>
          <div class="favicon-label">32×32 (retina)</div>
        </div>
        <div class="favicon-box">
          <div class="favicon-container">
            <img src="http://localhost:3000/favicon-48x48.png" width="48" height="48" alt="48x48">
          </div>
          <div class="favicon-label">48×48 (high-DPI)</div>
        </div>
        <div class="favicon-box">
          <div class="favicon-container">
            <img src="http://localhost:3000/favicon.svg" width="32" height="32" alt="SVG">
          </div>
          <div class="favicon-label">SVG (scalable)</div>
        </div>
      </div>
      <div class="note">These are shown at actual pixel sizes as they appear in browser tabs</div>
    </body>
    </html>
    `;

    await page.setContent(html);
    await page.waitForTimeout(1000);

    const outputPath = path.join(artifactsDir, `favicon-test-${theme}.png`);
    await page.screenshot({ path: outputPath });
    
    console.log(`✅ Created: ${outputPath}`);
    
    await context.close();
  }

  await browser.close();
  
  console.log('\n📁 Favicon test images saved to /opt/cursor/artifacts/');
  console.log('   - favicon-test-light.png');
  console.log('   - favicon-test-dark.png');
})();
