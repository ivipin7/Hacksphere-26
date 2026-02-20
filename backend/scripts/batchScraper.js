/**
 * Enhanced Batch Scraper - Following Python Approach
 * 
 * BATCH APPROACH (Like your Python script):
 * 1. Scrape product URLs from search results
 * 2. Visit each product page to get detailed info
 * 3. Extract images for OCR
 * 4. Compute compliance score
 * 5. Seed into MongoDB
 * 
 * Run scraper once before demo → seed 50–150 products across 3–4 categories.
 * In frontend: search MongoDB → show title, images, extracted fields, score %, missing declarations.
 * 
 * Usage:
 *   node scripts/batchScraper.js --platform=amazon --search="edible oil" --limit=15
 *   node scripts/batchScraper.js --platform=amazon --search="packaged biscuits" --limit=30
 *   node scripts/batchScraper.js --categories  # Scrape multiple categories
 */

const { chromium } = require('playwright');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');
const https = require('https');
const http = require('http');

// Load environment variables
dotenv.config({ path: path.join(__dirname, '..', '.env') });

// Models
const Product = require('../models/Product');
const Scan = require('../models/Scan');

// Compliance Engine
const { checkCompliance } = require('../services/complianceEngine');

// OCR Service
let tesseract = null;
try {
  tesseract = require('tesseract.js');
} catch (e) {
  console.log('Tesseract not available - will skip image OCR');
}

// ============================================================================
// MANDATORY LEGAL METROLOGY FIELDS (from Legal Metrology Rules 2011)
// ============================================================================
const MANDATORY_FIELDS = [
  'manufacturer_name',    // Manufacturer/packer/importer name & address
  'net_quantity',         // Net qty (weight/volume/count)
  'mrp',                  // MRP incl. taxes
  'consumer_care',        // Consumer care details (phone/email)
  'manufacture_date',     // Month/year of mfr/pack/import
  'best_before',          // Best before/expiry
  'country_origin',       // Country of origin
  'importer_details',     // If imported (only for imported goods)
];

// Extended fields for better compliance tracking
const EXTENDED_FIELDS = [
  'fssai_license',        // FSSAI license (for food products)
  'batch_number',         // Batch/lot number
  'manufacturer_address', // Complete manufacturer address
  'phone',                // Phone number
  'email',                // Email address
];

// ============================================================================
// REGEX PATTERNS FOR FIELD EXTRACTION (Enhanced from Python script)
// ============================================================================
const PATTERNS = {
  mrp: /(?:MRP|M\.R\.P|Maximum\s*Retail\s*Price|Price)[:\s]*[₹Rs.INR\s]*(\d+(?:[.,]\d{1,2})?)/i,
  net_quantity: /(?:Net\s*(?:Qty|Quantity|Wt|Weight|Content)|Contents?|Pack\s*Size)[:\s]*(\d+(?:\.\d+)?\s*(?:g|gm|gms|gram|grams|kg|kgs|kilogram|ml|mL|l|L|litre|liter|pcs|pieces|units|pack|nos|count))/i,
  manufacturer_name: /(?:Mfd\.?\s*by|Manufactured\s*by|Mfg\.?\s*by|Packed\s*by|Marketed\s*by|Packer|Brand)[:\s]*([A-Za-z][A-Za-z0-9\s,.\-&']+?)(?=\s*(?:,|\.|\n|$|Address|Net|MRP|Best|Exp|Ltd|Pvt))/i,
  country_origin: /(?:Country\s*of\s*Origin|Made\s*in|Product\s*of|Origin|Manufactured\s*in)[:\s]*([A-Za-z\s]+?)(?=\s*(?:,|\.|\n|$|MRP|Net|Mfg|\|))/i,
  manufacture_date: /(?:Mfg\.?\s*Date|Mfd\.?\s*Date|Manufactured|Date\s*of\s*Mfg|DOM|Pack(?:ed|ing)?\s*Date|Mfg)[:\s]*(\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4}|\w{3,9}[\s\-\/]?\d{2,4})/i,
  best_before: /(?:Exp(?:iry)?\.?\s*Date|Best\s*Before|Use\s*By|BB|Expiry|Shelf\s*Life)[:\s]*(\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4}|\w{3,9}[\s\-\/]?\d{2,4}|\d+\s*months?)/i,
  fssai_license: /(?:FSSAI|Lic(?:ense)?\.?\s*No\.?|License|FSSAI\s*Lic)[:\s#]*(\d{13,14})/i,
  consumer_care: /(?:Consumer\s*Care|Customer\s*Care|Toll\s*Free|Helpline|Contact|Support)[:\s]*([+\d\s\-()]{10,}|[\w.+-]+@[\w.-]+\.\w+)/i,
  importer_details: /(?:Imported\s*by|Importer|Import)[:\s]*([A-Za-z][A-Za-z0-9\s,.\-&']+?)(?=\s*(?:,|\.|\n|$|Address|Net|MRP))/i,
};

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));
const randomDelay = (min = 2000, max = 5000) => delay(Math.random() * (max - min) + min);

/**
 * Extract compliance fields from text using regex patterns
 */
function extractFieldsFromText(text) {
  if (!text) return {};
  
  const extracted = {};
  for (const [field, pattern] of Object.entries(PATTERNS)) {
    const match = text.match(pattern);
    if (match) {
      // For MRP, get just the number; for others, get the whole match or group 1
      if (field === 'mrp') {
        extracted[field] = match[1]?.trim();
      } else {
        extracted[field] = (match[1] || match[0])?.trim();
      }
    }
  }
  return extracted;
}

/**
 * Compute compliance score based on extracted fields
 */
function computeCompliance(ocrText, description, productName = '') {
  const fullText = [description, ocrText, productName].filter(Boolean).join(' ');
  const extracted = extractFieldsFromText(fullText);
  
  // Count present fields
  let present = 0;
  const missing = [];
  const violations = [];
  
  for (const field of MANDATORY_FIELDS) {
    if (extracted[field] && extracted[field].length > 1) {
      present++;
    } else {
      // importer_details only required for imported products
      if (field === 'importer_details') {
        const isImported = fullText.toLowerCase().includes('import') || 
                          (extracted.country_origin && !extracted.country_origin.toLowerCase().includes('india'));
        if (!isImported) {
          present++; // Not required for non-imported
          continue;
        }
      }
      missing.push(field);
      violations.push({
        field: field.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
        description: `${field.replace(/_/g, ' ')} is missing or not clearly displayed`,
        severity: ['mrp', 'net_quantity', 'manufacturer_name'].includes(field) ? 'critical' : 'warning'
      });
    }
  }
  
  const score = Math.round((present / MANDATORY_FIELDS.length) * 100);
  
  return {
    complianceScore: score,
    status: score >= 80 ? 'compliant' : score >= 60 ? 'warning' : 'non-compliant',
    violations,
    extractedFields: extracted,
    missing,
  };
}

/**
 * Enhanced OCR using Tesseract.js with confidence scores
 */
async function ocrImage(imageUrl, includeConfidence = false) {
  if (!tesseract || !imageUrl) return includeConfidence ? { text: '', confidence: 0 } : '';
  
  try {
    console.log(`      🔍 OCR: ${imageUrl.substring(0, 50)}...`);
    const { data } = await tesseract.recognize(imageUrl, 'eng+hin', {
      logger: () => {}, // Suppress logs
      // Improve OCR accuracy
      tessedit_pageseg_mode: tesseract.PSM.AUTO,
      tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,@:/-+()# ',
    });
    
    if (includeConfidence) {
      return {
        text: data.text || '',
        confidence: data.confidence || 0,
      };
    }
    return data.text || '';
  } catch (e) {
    console.log(`      ⚠️ OCR failed: ${e.message.substring(0, 30)}`);
    return includeConfidence ? { text: '', confidence: 0 } : '';
  }
}

// ============================================================================
// AMAZON INDIA SCRAPER (Following Python Approach)
// ============================================================================
async function scrapeAmazonIndia(query = 'packaged biscuits', maxItems = 30, pincode = '400001') {
  console.log(`\n📦 AMAZON INDIA SCRAPER`);
  console.log(`   Query: "${query}"`);
  console.log(`   Max items: ${maxItems}`);
  console.log(`   Pincode: ${pincode}`);
  console.log('─'.repeat(50));
  
  const products = [];
  let browser = null;
  
  try {
    browser = await chromium.launch({
      headless: true,
      args: ['--disable-blink-features=AutomationControlled', '--no-sandbox', '--disable-setuid-sandbox']
    });
    
    const context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      locale: 'en-IN',
      timezoneId: 'Asia/Kolkata',
    });
    
    const page = await context.newPage();
    
    // Go to Amazon and optionally set pincode
    console.log('   → Opening Amazon.in...');
    await page.goto('https://www.amazon.in/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await randomDelay(2000, 4000);
    
    // Search for products
    const searchUrl = `https://www.amazon.in/s?k=${encodeURIComponent(query)}`;
    console.log(`   → Searching: ${searchUrl}`);
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await randomDelay(3000, 5000);
    
    // Get product links (ASIN-based)
    const productLinks = await page.locator('a.a-link-normal.s-no-outline, [data-component-type="s-search-result"] h2 a').all();
    const urls = [];
    
    for (const link of productLinks.slice(0, maxItems * 2)) {
      try {
        const href = await link.getAttribute('href');
        if (href && href.includes('/dp/')) {
          const fullUrl = href.startsWith('http') ? href : `https://www.amazon.in${href}`;
          // Extract clean URL (remove ref params)
          const cleanUrl = fullUrl.split('/ref=')[0];
          if (!urls.includes(cleanUrl) && cleanUrl.includes('/dp/')) {
            urls.push(cleanUrl);
          }
        }
      } catch (e) {}
    }
    
    console.log(`   → Found ${urls.length} product URLs\n`);
    
    // Visit each product page
    for (let i = 0; i < Math.min(urls.length, maxItems); i++) {
      const url = urls[i];
      console.log(`   [${i + 1}/${Math.min(urls.length, maxItems)}] ${url.substring(0, 70)}...`);
      
      try {
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
        await randomDelay(3000 + i * 500, 5000 + i * 500); // Increasing delay (polite)
        
        // Wait for main content to load
        await page.waitForSelector('#productTitle, #title, span#productTitle', { timeout: 10000 }).catch(() => {});
        
        // Extract title - try multiple selectors
        let title = 'Unknown Product';
        try {
          const titleEl = page.locator('#productTitle');
          if (await titleEl.count() > 0) {
            title = await titleEl.innerText({ timeout: 5000 });
          }
        } catch (e) {}
        if (title === 'Unknown Product') {
          try {
            const titleSpan = page.locator('span#productTitle, h1#title span');
            if (await titleSpan.count() > 0) {
              title = await titleSpan.first().innerText({ timeout: 3000 });
            }
          } catch (e) {}
        }
        title = title.trim();
        
        // Extract price - be more specific
        let priceText = '';
        try {
          const priceEl = page.locator('.a-price[data-a-size="xl"] .a-offscreen, .priceToPay .a-offscreen').first();
          if (await priceEl.count() > 0) {
            priceText = await priceEl.innerText({ timeout: 3000 });
          }
        } catch (e) {}
        if (!priceText) {
          try {
            priceText = await page.locator('.a-price-whole').first().innerText({ timeout: 3000 });
          } catch (e) {}
        }
        
        // Extract MRP (if different from price)
        let mrpText = '';
        try {
          const mrpEl = page.locator('.basisPrice .a-offscreen, .a-text-price .a-offscreen').first();
          if (await mrpEl.count() > 0) {
            mrpText = await mrpEl.innerText({ timeout: 3000 });
          }
        } catch (e) {}
        
        // Extract description/features
        let description = '';
        try {
          const descEl = page.locator('#feature-bullets');
          if (await descEl.count() > 0) {
            description = await descEl.innerText({ timeout: 5000 });
          }
        } catch (e) {}
        if (!description) {
          try {
            description = await page.locator('#productDescription').innerText({ timeout: 3000 });
          } catch (e) {}
        }
        
        // Extract product details table - very useful for compliance info
        let detailsTable = '';
        try {
          const detailsEl = page.locator('#productDetails_detailBullets_sections1, #detailBullets_feature_div');
          if (await detailsEl.count() > 0) {
            detailsTable = await detailsEl.innerText({ timeout: 5000 });
          }
        } catch (e) {}
        if (!detailsTable) {
          try {
            detailsTable = await page.locator('#prodDetails').innerText({ timeout: 3000 });
          } catch (e) {}
        }
        
        // Get images - focus on product images, not icons
        const imageUrls = [];
        
        // Main landing image
        try {
          const mainImg = page.locator('#landingImage');
          if (await mainImg.count() > 0) {
            const src = await mainImg.getAttribute('src');
            if (src && src.includes('images/I/')) imageUrls.push(src);
          }
        } catch (e) {}
        
        // Also try imgBlkFront
        try {
          const frontImg = page.locator('#imgBlkFront');
          if (await frontImg.count() > 0) {
            const src = await frontImg.getAttribute('src');
            if (src && src.includes('images/I/') && !imageUrls.includes(src)) imageUrls.push(src);
          }
        } catch (e) {}
        
        // Gallery thumbnails → convert to large
        // Gallery thumbnails → convert to large (only product images)
        const thumbs = await page.locator('#altImages img.a-dynamic-image, #imageBlock img').all();
        for (const thumb of thumbs.slice(0, 5)) {
          try {
            let src = await thumb.getAttribute('src');
            // Only include actual product images from Amazon CDN
            if (src && src.includes('images/I/') && !src.includes('G/31')) {
              // Convert thumbnail to large image
              src = src.replace(/\._[A-Z0-9_]+_\./, '._SL1500_.');
              if (!imageUrls.includes(src)) imageUrls.push(src);
            }
          } catch (e) {}
        }
        
        // Combine all text for extraction
        const fullText = [title, description, detailsTable].filter(Boolean).join('\n');
        
        // Extract fields from text
        const extracted = extractFieldsFromText(fullText);
        
        // Try to extract net quantity from title (common pattern)
        if (!extracted.net_quantity) {
          const qtyMatch = title.match(/(\d+(?:\.\d+)?\s*(?:g|gm|kg|ml|l|L|pcs|pack|count|units))/i);
          if (qtyMatch) extracted.net_quantity = qtyMatch[1];
        }
        
        // OCR first 3-4 images (front, back, sides where Legal Metrology info is)
        // Only OCR actual product images from Amazon CDN (images/I/)
        let ocrText = '';
        let ocrConfidenceScores = [];
        if (tesseract && imageUrls.length > 0) {
          const productImages = imageUrls.filter(url => url.includes('images/I/') && !url.includes('G/31'));
          console.log(`      📸 Processing ${Math.min(productImages.length, 4)} images for OCR...`);
          for (const imgUrl of productImages.slice(0, 4)) {
            try {
              const result = await ocrImage(imgUrl, true);
              if (result.text && result.text.length > 10) {
                ocrText += ' ' + result.text;
                ocrConfidenceScores.push(result.confidence);
                console.log(`      ✓ OCR confidence: ${Math.round(result.confidence)}%`);
              }
            } catch (e) {}
          }
        }
        const avgOcrConfidence = ocrConfidenceScores.length > 0 
          ? Math.round(ocrConfidenceScores.reduce((a, b) => a + b, 0) / ocrConfidenceScores.length)
          : 0;
        
        // Compute compliance
        const compliance = computeCompliance(ocrText, fullText, title);
        
        // Build product document
        const product = {
          timestamp: new Date().toISOString(),
          platform: 'Amazon',
          query,
          name: title.trim().substring(0, 200),
          platformUrl: url,
          price: priceText ? priceText.trim() : '',
          mrp: mrpText || extracted.mrp ? `₹${(mrpText || extracted.mrp).replace(/[^\d.]/g, '')}` : '',
          image: imageUrls[0] || '',
          imageUrls,
          description: description.substring(0, 1000),
          ocrText: ocrText.substring(0, 2000),
          pincode,
          // Extracted compliance fields
          netQuantity: extracted.net_quantity || '',
          manufacturer: extracted.manufacturer_name || '',
          countryOfOrigin: extracted.country_origin || 'India',
          dateOfManufacture: extracted.manufacture_date || '',
          expiryDate: extracted.best_before || '',
          fssaiLicense: extracted.fssai_license || '',
          batchNumber: extracted.batch_number || '',
          consumerCare: extracted.consumer_care || extracted.phone || extracted.email || '',
          manufacturerAddress: extracted.manufacturer_address || '',
          importerDetails: extracted.importer_details || '',
          // OCR metadata
          ocrConfidence: avgOcrConfidence,
          ocrProcessedImages: ocrConfidenceScores.length,
          // Compliance results
          complianceScore: compliance.complianceScore,
          status: compliance.status,
          violations: compliance.violations,
          extractedFields: compliance.extractedFields,
        };
        
        products.push(product);
        
        const statusIcon = compliance.status === 'compliant' ? '✅' : 
                          compliance.status === 'warning' ? '⚠️' : '❌';
        console.log(`      ${statusIcon} Score: ${compliance.complianceScore}% | ${title.substring(0, 50)}...`);
        
      } catch (err) {
        console.log(`      ✗ Skip: ${err.message.substring(0, 50)}`);
        await randomDelay(8000, 12000); // Backoff on error
      }
    }
    
    await browser.close();
    
  } catch (error) {
    console.error('Amazon scraper error:', error.message);
    if (browser) await browser.close();
  }
  
  console.log(`\n   📊 Scraped ${products.length} products from Amazon`);
  return products;
}

// ============================================================================
// FLIPKART SCRAPER (Similar approach)
// ============================================================================
async function scrapeFlipkart(query = 'packaged biscuits', maxItems = 20, pincode = '400001') {
  console.log(`\n🛍️ FLIPKART SCRAPER`);
  console.log(`   Query: "${query}"`);
  console.log('─'.repeat(50));
  
  const products = [];
  let browser = null;
  
  try {
    browser = await chromium.launch({
      headless: true,
      args: ['--disable-blink-features=AutomationControlled', '--no-sandbox']
    });
    
    const context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      locale: 'en-IN',
    });
    
    const page = await context.newPage();
    
    // Search Flipkart
    const searchUrl = `https://www.flipkart.com/search?q=${encodeURIComponent(query)}&otracker=search&marketplace=GROCERY`;
    console.log(`   → Searching: ${searchUrl}`);
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await randomDelay(3000, 5000);
    
    // Close login popup if present
    try {
      await page.locator('button._2KpZ6l._2doB4z').click({ timeout: 3000 });
    } catch (e) {}
    
    // Get product links
    const productLinks = await page.locator('a[href*="/p/"], a._1fQZEK, a.CGtC98').all();
    const urls = [];
    
    for (const link of productLinks.slice(0, maxItems * 2)) {
      try {
        const href = await link.getAttribute('href');
        if (href && href.includes('/p/')) {
          const fullUrl = href.startsWith('http') ? href : `https://www.flipkart.com${href}`;
          if (!urls.includes(fullUrl)) urls.push(fullUrl);
        }
      } catch (e) {}
    }
    
    console.log(`   → Found ${urls.length} product URLs\n`);
    
    // Visit each product page
    for (let i = 0; i < Math.min(urls.length, maxItems); i++) {
      const url = urls[i];
      console.log(`   [${i + 1}/${Math.min(urls.length, maxItems)}] Scraping...`);
      
      try {
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
        await randomDelay(2000 + i * 300, 4000 + i * 300);
        
        // Extract details
        const title = await page.locator('.B_NuCI, h1 span').first().innerText({ timeout: 5000 })
          .catch(() => 'Unknown');
        
        const priceText = await page.locator('._30jeq3, ._16Jk6d').first().innerText({ timeout: 3000 })
          .catch(() => '');
        
        const mrpText = await page.locator('._3I9_wc, ._2mrwq5').first().innerText({ timeout: 3000 })
          .catch(() => '');
        
        const description = await page.locator('._1mXcCf, ._2418kt, ._3Djpdu').innerText({ timeout: 5000 })
          .catch(() => '');
        
        // Get images
        const imageUrls = [];
        const images = await page.locator('._396cs4, ._2r_T1I, img[loading="eager"]').all();
        for (const img of images.slice(0, 5)) {
          const src = await img.getAttribute('src').catch(() => null);
          if (src && src.includes('flipkart')) imageUrls.push(src);
        }
        
        // Extract and compute compliance
        const fullText = [title, description].filter(Boolean).join('\n');
        const compliance = computeCompliance('', fullText, title);
        
        const product = {
          timestamp: new Date().toISOString(),
          platform: 'Flipkart',
          query,
          name: title.trim().substring(0, 200),
          platformUrl: url,
          price: priceText.trim(),
          mrp: mrpText.trim(),
          image: imageUrls[0] || '',
          imageUrls,
          description: description.substring(0, 1000),
          pincode,
          netQuantity: compliance.extractedFields.net_quantity || '',
          manufacturer: compliance.extractedFields.manufacturer_name || '',
          countryOfOrigin: compliance.extractedFields.country_origin || 'India',
          complianceScore: compliance.complianceScore,
          status: compliance.status,
          violations: compliance.violations,
        };
        
        products.push(product);
        
        const statusIcon = compliance.status === 'compliant' ? '✅' : 
                          compliance.status === 'warning' ? '⚠️' : '❌';
        console.log(`      ${statusIcon} Score: ${compliance.complianceScore}% | ${title.substring(0, 50)}...`);
        
      } catch (err) {
        console.log(`      ✗ Skip: ${err.message.substring(0, 40)}`);
      }
    }
    
    await browser.close();
    
  } catch (error) {
    console.error('Flipkart scraper error:', error.message);
    if (browser) await browser.close();
  }
  
  console.log(`\n   📊 Scraped ${products.length} products from Flipkart`);
  return products;
}

// ============================================================================
// BIGBASKET SCRAPER
// ============================================================================
async function scrapeBigBasket(query = 'packaged snacks', maxItems = 20, pincode = '400001') {
  console.log(`\n🛒 BIGBASKET SCRAPER`);
  console.log(`   Query: "${query}"`);
  console.log('─'.repeat(50));
  
  const products = [];
  let browser = null;
  
  try {
    browser = await chromium.launch({
      headless: true,
      args: ['--disable-blink-features=AutomationControlled', '--no-sandbox']
    });
    
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      locale: 'en-IN',
      timezoneId: 'Asia/Kolkata',
    });
    
    const page = await context.newPage();
    
    console.log('   → Opening BigBasket...');
    await page.goto('https://www.bigbasket.com/', { waitUntil: 'domcontentloaded', timeout: 45000 });
    await randomDelay(3000, 5000);
    
    // Try to set pincode
    try {
      const pincodeInput = page.locator('input[placeholder*="pincode"], input[placeholder*="Pincode"]').first();
      if (await pincodeInput.isVisible({ timeout: 5000 })) {
        await pincodeInput.fill(pincode);
        await pincodeInput.press('Enter');
        await randomDelay(3000, 5000);
      }
    } catch (e) {}
    
    // Search
    const searchUrl = `https://www.bigbasket.com/ps/?q=${encodeURIComponent(query)}&nc=nb`;
    console.log(`   → Searching: ${searchUrl}`);
    await page.goto(searchUrl, { waitUntil: 'networkidle', timeout: 60000 });
    await randomDelay(3000, 5000);
    
    // Get product cards directly from search results
    const cards = await page.locator('[qa="product"], .SKUDeck, [data-testid="product-card"]').all();
    console.log(`   → Found ${cards.length} product cards\n`);
    
    for (let i = 0; i < Math.min(cards.length, maxItems); i++) {
      const card = cards[i];
      
      try {
        const name = await card.locator('h3, [qa="product-name"], .DeckName').first().innerText({ timeout: 5000 })
          .catch(() => 'Unknown');
        
        const priceText = await card.locator('[qa="price"], .DiscountedPrice').first().innerText({ timeout: 3000 })
          .catch(() => '');
        
        const mrpText = await card.locator('[qa="mrp"], .MRPPrice').first().innerText({ timeout: 3000 })
          .catch(() => '');
        
        const imageUrl = await card.locator('img').first().getAttribute('src')
          .catch(() => '');
        
        const qtyText = await card.locator('[qa="pack-desc"], .PackChanger').first().innerText({ timeout: 3000 })
          .catch(() => '');
        
        const compliance = computeCompliance('', name + ' ' + qtyText, name);
        
        const product = {
          timestamp: new Date().toISOString(),
          platform: 'BigBasket',
          query,
          name: name.trim(),
          platformUrl: `https://www.bigbasket.com/ps/?q=${encodeURIComponent(name)}`,
          price: priceText.trim(),
          mrp: mrpText.trim(),
          image: imageUrl,
          pincode,
          netQuantity: qtyText.trim(),
          manufacturer: '',
          countryOfOrigin: 'India',
          complianceScore: compliance.complianceScore,
          status: compliance.status,
          violations: compliance.violations,
        };
        
        products.push(product);
        console.log(`   [${i + 1}] ${compliance.status === 'compliant' ? '✅' : '❌'} ${name.substring(0, 50)}`);
        
      } catch (err) {
        console.log(`   [${i + 1}] ✗ Skip`);
      }
    }
    
    await browser.close();
    
  } catch (error) {
    console.error('BigBasket scraper error:', error.message);
    if (browser) await browser.close();
  }
  
  console.log(`\n   📊 Scraped ${products.length} products from BigBasket`);
  return products;
}

// ============================================================================
// BLINKIT SCRAPER
// ============================================================================
async function scrapeBlinkit(query = 'milk', maxItems = 20, pincode = '400001') {
  console.log(`\n⚡ BLINKIT SCRAPER`);
  console.log(`   Query: "${query}"`);
  console.log('─'.repeat(50));
  
  const products = [];
  let browser = null;
  
  try {
    browser = await chromium.launch({
      headless: true,
      args: ['--disable-blink-features=AutomationControlled', '--no-sandbox']
    });
    
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      locale: 'en-IN',
      timezoneId: 'Asia/Kolkata',
    });
    
    const page = await context.newPage();
    
    console.log('   → Opening Blinkit...');
    await page.goto('https://blinkit.com/', { waitUntil: 'domcontentloaded', timeout: 45000 });
    await randomDelay(3000, 5000);
    
    // Location popup
    try {
      const locationInput = page.locator('input[placeholder*="location"], input[placeholder*="pincode"]').first();
      if (await locationInput.isVisible({ timeout: 5000 })) {
        await locationInput.fill(pincode);
        await locationInput.press('Enter');
        await randomDelay(4000, 6000);
      }
    } catch (e) {}
    
    // Search
    const searchUrl = `https://blinkit.com/s/?q=${encodeURIComponent(query)}`;
    console.log(`   → Searching: ${searchUrl}`);
    await page.goto(searchUrl, { waitUntil: 'networkidle', timeout: 60000 });
    await randomDelay(4000, 6000);
    
    // Get product cards
    const cards = await page.locator('[data-testid="product-card"], div[class*="Product"], .ProductCard').all();
    console.log(`   → Found ${cards.length} product cards\n`);
    
    for (let i = 0; i < Math.min(cards.length, maxItems); i++) {
      const card = cards[i];
      
      try {
        const name = await card.locator('[data-testid="product-name"], h3, div[class*="name"]').first()
          .innerText({ timeout: 5000 }).catch(() => 'Unknown');
        
        const priceText = await card.locator('[data-testid="product-price"], span[class*="price"]').first()
          .innerText({ timeout: 3000 }).catch(() => '');
        
        const mrpText = await card.locator('span[class*="mrp"], del').first()
          .innerText({ timeout: 3000 }).catch(() => '');
        
        const qtyText = await card.locator('[data-testid="product-weight"], span[class*="unit"]').first()
          .innerText({ timeout: 3000 }).catch(() => '');
        
        const imageUrl = await card.locator('img').first().getAttribute('src').catch(() => '');
        
        const compliance = computeCompliance('', name + ' ' + qtyText, name);
        
        const product = {
          timestamp: new Date().toISOString(),
          platform: 'Blinkit',
          query,
          name: name.trim(),
          platformUrl: '',
          price: priceText.trim(),
          mrp: mrpText.trim(),
          image: imageUrl,
          pincode,
          netQuantity: qtyText.trim(),
          manufacturer: '',
          countryOfOrigin: 'India',
          complianceScore: compliance.complianceScore,
          status: compliance.status,
          violations: compliance.violations,
        };
        
        products.push(product);
        console.log(`   [${i + 1}] ${compliance.status === 'compliant' ? '✅' : '❌'} ${name.substring(0, 50)}`);
        
      } catch (err) {}
    }
    
    await browser.close();
    
  } catch (error) {
    console.error('Blinkit scraper error:', error.message);
    if (browser) await browser.close();
  }
  
  console.log(`\n   📊 Scraped ${products.length} products from Blinkit`);
  return products;
}

// ============================================================================
// SAVE TO MONGODB
// ============================================================================
async function saveToMongoDB(products, scanId = null) {
  console.log(`\n💾 SAVING TO MONGODB`);
  console.log('─'.repeat(50));
  
  let saved = 0;
  let compliant = 0;
  let nonCompliant = 0;
  let warning = 0;
  let totalScore = 0;
  
  for (const productData of products) {
    try {
      // Use compliance engine for consistent scoring
      const complianceResult = checkCompliance(productData);
      
      // Upsert to avoid duplicates
      await Product.findOneAndUpdate(
        { platformUrl: productData.platformUrl, name: productData.name },
        {
          ...productData,
          ...complianceResult,
          scanId,
          scannedAt: new Date(),
        },
        { upsert: true, new: true }
      );
      
      saved++;
      totalScore += complianceResult.complianceScore;
      
      if (complianceResult.status === 'compliant') compliant++;
      else if (complianceResult.status === 'warning') warning++;
      else nonCompliant++;
      
    } catch (err) {
      console.error(`   ✗ Failed to save: ${err.message.substring(0, 50)}`);
    }
  }
  
  console.log(`   Saved: ${saved} products`);
  console.log(`   ✅ Compliant: ${compliant}`);
  console.log(`   ⚠️ Warning: ${warning}`);
  console.log(`   ❌ Non-Compliant: ${nonCompliant}`);
  console.log(`   📈 Average Score: ${saved > 0 ? Math.round(totalScore / saved) : 0}%`);
  
  return { saved, compliant, warning, nonCompliant, avgScore: saved > 0 ? Math.round(totalScore / saved) : 0 };
}

// ============================================================================
// MAIN FUNCTION
// ============================================================================
async function main() {
  const args = process.argv.slice(2);
  const getArg = (name, def) => {
    const arg = args.find(a => a.startsWith(`--${name}=`));
    return arg ? arg.split('=')[1] : def;
  };
  
  const platform = getArg('platform', 'amazon').toLowerCase();
  const search = getArg('search', 'packaged biscuits');
  const pincode = getArg('pincode', '400001');
  const limit = parseInt(getArg('limit', '15'));
  const categories = args.includes('--categories');
  
  console.log('═'.repeat(60));
  console.log('🔍 LEGAL METROLOGY COMPLIANCE - BATCH SCRAPER');
  console.log('═'.repeat(60));
  console.log(`Platform: ${platform}`);
  console.log(`Search: "${search}"`);
  console.log(`Pincode: ${pincode}`);
  console.log(`Limit: ${limit} products per platform`);
  console.log('═'.repeat(60));
  
  // Connect to MongoDB
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✓ MongoDB connected');
  } catch (err) {
    console.error('✗ MongoDB connection failed:', err.message);
    process.exit(1);
  }
  
  // Platform name mapping
  const platformMap = {
    'amazon': 'Amazon', 'flipkart': 'Flipkart',
    'bigbasket': 'BigBasket', 'blinkit': 'Blinkit',
  };
  
  // Create scan record
  const scan = await Scan.create({
    keyword: search,
    platforms: platform === 'all' ? ['Amazon', 'Flipkart', 'BigBasket', 'Blinkit'] : [platformMap[platform] || 'Other'],
    status: 'running',
    startedAt: new Date(),
  });
  
  console.log(`\n📋 Scan ID: ${scan._id}\n`);
  
  let allProducts = [];
  
  // Scrape based on platform
  if (categories) {
    // Scrape multiple categories
    const categoryList = ['packaged biscuits', 'edible oil', 'packaged snacks', 'milk', 'shampoo'];
    for (const cat of categoryList) {
      const products = await scrapeAmazonIndia(cat, 10, pincode);
      allProducts.push(...products);
    }
  } else {
    if (platform === 'amazon' || platform === 'all') {
      const products = await scrapeAmazonIndia(search, limit, pincode);
      allProducts.push(...products);
    }
    
    if (platform === 'flipkart' || platform === 'all') {
      const products = await scrapeFlipkart(search, limit, pincode);
      allProducts.push(...products);
    }
    
    if (platform === 'bigbasket' || platform === 'all') {
      const products = await scrapeBigBasket(search, limit, pincode);
      allProducts.push(...products);
    }
    
    if (platform === 'blinkit' || platform === 'all') {
      const products = await scrapeBlinkit(search, limit, pincode);
      allProducts.push(...products);
    }
  }
  
  // Save to MongoDB
  if (allProducts.length > 0) {
    const result = await saveToMongoDB(allProducts, scan._id);
    
    // Update scan record
    await Scan.findByIdAndUpdate(scan._id, {
      status: 'completed',
      completedAt: new Date(),
      productsFound: result.saved,
      productsProcessed: result.saved,
      compliantCount: result.compliant,
      nonCompliantCount: result.nonCompliant,
      warningCount: result.warning,
      averageScore: result.avgScore,
    });
  } else {
    await Scan.findByIdAndUpdate(scan._id, {
      status: 'completed',
      completedAt: new Date(),
      productsFound: 0,
      errorMessage: 'No products found - sites may be blocking',
    });
  }
  
  console.log('\n' + '═'.repeat(60));
  console.log('✅ BATCH SCRAPE COMPLETE');
  console.log('═'.repeat(60));
  console.log(`Total Products: ${allProducts.length}`);
  console.log(`Scan ID: ${scan._id}`);
  console.log('\nNext: Query MongoDB in your frontend to show compliance scores!');
  console.log('═'.repeat(60));
  
  await mongoose.disconnect();
  process.exit(0);
}

// Run
if (require.main === module) {
  main().catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
  });
}

// Export for API use
module.exports = {
  scrapeAmazonIndia,
  scrapeFlipkart,
  scrapeBigBasket,
  scrapeBlinkit,
  saveToMongoDB,
  computeCompliance,
  extractFieldsFromText,
  MANDATORY_FIELDS,
  PATTERNS,
};
