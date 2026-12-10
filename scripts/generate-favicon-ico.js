#!/usr/bin/env node
/**
 * Generate favicon.ico from PNG files
 * Run with: node scripts/generate-favicon-ico.js
 */

const toIco = require('to-ico');
const fs = require('fs');
const path = require('path');

const publicDir = path.join(__dirname, '..', 'public');

async function generateFavicon() {
  console.log('🎨 Generating favicon.ico...\n');

  const pngFiles = [
    fs.readFileSync(path.join(publicDir, 'favicon-16x16.png')),
    fs.readFileSync(path.join(publicDir, 'favicon-32x32.png')),
    fs.readFileSync(path.join(publicDir, 'favicon-48x48.png'))
  ];

  try {
    const buf = await toIco(pngFiles);
    fs.writeFileSync(path.join(publicDir, 'favicon.ico'), buf);
    
    console.log('✅ favicon.ico generated successfully!');
    console.log('   Contains sizes: 16x16, 32x32, 48x48');
  } catch (error) {
    console.error('Error generating favicon.ico:', error);
  }
}

generateFavicon();
