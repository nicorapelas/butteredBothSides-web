#!/usr/bin/env node
/**
 * Generate Buttered Both Sides icons using node-canvas
 * Run with: node scripts/generate-icons.js
 */

const fs = require('fs');
const path = require('path');

const publicDir = path.join(__dirname, '..', 'public');

// 1. Create base SVG icon with FILLED bold diamond
const iconSVG = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="diamondGradient" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#00ffd5;stop-opacity:1" />
      <stop offset="50%" style="stop-color:#00ffd5;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#b450ff;stop-opacity:0.8" />
    </linearGradient>
    <radialGradient id="bgGlow">
      <stop offset="0%" style="stop-color:#00ffd5;stop-opacity:0.15" />
      <stop offset="100%" style="stop-color:#00ffd5;stop-opacity:0" />
    </radialGradient>
  </defs>
  <rect width="512" height="512" fill="#0a0a0f"/>
  <ellipse cx="256" cy="256" rx="200" ry="200" fill="url(#bgGlow)"/>
  <g transform="translate(256, 256)">
    <!-- Large filled diamond -->
    <path d="M 0,-130 L 110,0 L 0,130 L -110,0 Z" 
          fill="url(#diamondGradient)"/>
    <!-- Bright outline -->
    <path d="M 0,-130 L 110,0 L 0,130 L -110,0 Z" 
          fill="none" 
          stroke="#00ffd5" 
          stroke-width="4" 
          stroke-linejoin="miter"
          opacity="0.8"/>
  </g>
</svg>`;

// 2. Create compact favicon SVG - MUCH BOLDER, fills more space
const faviconSVG = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="32" height="32" viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="favGradient" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#00ffd5;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#b450ff;stop-opacity:0.9" />
    </linearGradient>
  </defs>
  <rect width="32" height="32" fill="#0a0a0f"/>
  <g transform="translate(16, 16)">
    <!-- Large filled diamond that takes up most of the space -->
    <path d="M 0,-12 L 11,0 L 0,12 L -11,0 Z" 
          fill="url(#favGradient)"/>
    <!-- Bright outline for definition -->
    <path d="M 0,-12 L 11,0 L 0,12 L -11,0 Z" 
          fill="none" 
          stroke="#00ffd5" 
          stroke-width="1.5" 
          stroke-linejoin="miter"
          opacity="0.6"/>
  </g>
</svg>`;

// 3. Create OG image with wordmark (keep as is - Nico loves it)
const ogImageSVG = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="bg-gradient">
      <stop offset="0%" style="stop-color:#0a0a0f;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#0a0a0f;stop-opacity:1" />
    </radialGradient>
    <linearGradient id="text-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" style="stop-color:#00ffd5;stop-opacity:1" />
      <stop offset="50%" style="stop-color:#b450ff;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#ff3c78;stop-opacity:1" />
    </linearGradient>
    <radialGradient id="glow">
      <stop offset="0%" style="stop-color:#00ffd5;stop-opacity:0.3" />
      <stop offset="100%" style="stop-color:#00ffd5;stop-opacity:0" />
    </radialGradient>
  </defs>
  
  <!-- Background -->
  <rect width="1200" height="630" fill="url(#bg-gradient)"/>
  
  <!-- Subtle grid overlay -->
  <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
    <path d="M 48 0 L 0 0 0 48" fill="none" stroke="rgba(0, 255, 213, 0.03)" stroke-width="1"/>
  </pattern>
  <rect width="1200" height="630" fill="url(#grid)"/>
  
  <!-- Floating shapes background -->
  <circle cx="150" cy="100" r="4" fill="#00ffd5" opacity="0.4"/>
  <circle cx="1050" cy="150" r="3" fill="#b450ff" opacity="0.4"/>
  <rect x="200" y="500" width="6" height="6" fill="none" stroke="#ff3c78" stroke-width="1" opacity="0.3" transform="rotate(45 203 503)"/>
  <circle cx="950" cy="500" r="4" fill="#00ffd5" opacity="0.3"/>
  
  <!-- Main diamond symbol -->
  <g transform="translate(220, 315)">
    <ellipse cx="0" cy="0" rx="140" ry="140" fill="url(#glow)" opacity="0.4"/>
    <path d="M 0,-80 L 80,0 L 0,80 L -80,0 Z" 
          fill="none" 
          stroke="#00ffd5" 
          stroke-width="10" 
          stroke-linejoin="miter"/>
    <path d="M 0,-80 L 80,0 L 0,80 L -80,0 Z" 
          fill="none" 
          stroke="#b450ff" 
          stroke-width="4" 
          stroke-linejoin="miter"
          opacity="0.5"/>
    <circle cx="0" cy="0" r="6" fill="#b450ff"/>
  </g>
  
  <!-- Wordmark -->
  <text x="420" y="280" 
        font-family="'Space Grotesk', sans-serif" 
        font-size="72" 
        font-weight="700" 
        fill="url(#text-gradient)"
        letter-spacing="-0.02em">ButteredBothSides</text>
  
  <!-- Tagline -->
  <text x="420" y="340" 
        font-family="'JetBrains Mono', monospace" 
        font-size="24" 
        fill="#8888a0"
        letter-spacing="0.2em">WEB &amp; SOFTWARE DEVELOPMENT</text>
  
  <!-- Location -->
  <text x="420" y="380" 
        font-family="'JetBrains Mono', monospace" 
        font-size="18" 
        fill="#55556a">Johannesburg, South Africa</text>
</svg>`;

// Save SVGs
fs.writeFileSync(path.join(publicDir, 'icon.svg'), iconSVG);
fs.writeFileSync(path.join(publicDir, 'favicon.svg'), faviconSVG);
fs.writeFileSync(path.join(publicDir, 'og-image.svg'), ogImageSVG);

console.log('✅ SVG files created:');
console.log('  - public/icon.svg (base icon, 512x512) - BOLD filled diamond');
console.log('  - public/favicon.svg (compact favicon) - BOLD filled, takes up more space');
console.log('  - public/og-image.svg (Open Graph image) - kept as is');
console.log('\nNext: Run generate-png-icons.js to create PNG versions');
