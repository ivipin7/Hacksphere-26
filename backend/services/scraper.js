/**
 * E-Commerce Scraper Service - Production Implementation
 * Uses Playwright for reliable scraping of Amazon, Flipkart, and Zepto
 * NO SIMULATED/FAKE DATA - Real scraping only
 */

const { chromium } = require('playwright');

// Delay utility
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// Shared browser instance for efficiency
let browserInstance = null;

async function getBrowser() {
  if (!browserInstance) {
    browserInstance = await chromium.launch({
      headless: true,
      args: [
        '--disable-blink-features=AutomationControlled',
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
      ]
    });
  }
  return browserInstance;
}

async function closeBrowser() {
  if (browserInstance) {
    await browserInstance.close();
    browserInstance = null;
  }
}

/**
 * Search Amazon India using Playwright
 */
async function searchAmazon(keyword, limit = 10) {
  const products = [];
  let context = null;
  
  try {
    console.log(`🔍 Searching Amazon for: ${keyword}`);
    
    const browser = await getBrowser();
    context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
      locale: 'en-IN',
      timezoneId: 'Asia/Kolkata',
    });
    
    const page = await context.newPage();
    
    // Go to Amazon search
    const searchUrl = `https://www.amazon.in/s?k=${encodeURIComponent(keyword)}`;
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(2000);
    
    // Wait for search results
    try {
      await page.waitForSelector('[data-component-type="s-search-result"]', { timeout: 10000 });
    } catch (e) {
      console.log('   → No Amazon search results found or page blocked');
      await context.close();
      return products;
    }
    
    // Get all product cards
    const cards = await page.locator('[data-component-type="s-search-result"]').all();
    console.log(`   → Found ${cards.length} product cards on Amazon`);
    
    for (let i = 0; i < Math.min(cards.length, limit); i++) {
      try {
        const card = cards[i];
        
        // Extract ASIN
        const asin = await card.getAttribute('data-asin') || '';
        
        // Product name
        const name = await card.locator('h2 a span, h2 span a span, .a-text-normal').first()
          .innerText({ timeout: 3000 }).catch(() => '');
        
        if (!name || !asin) continue;
        
        // Price
        const priceText = await card.locator('.a-price-whole').first()
          .innerText({ timeout: 2000 }).catch(() => '');
        const price = priceText ? `₹${priceText.replace(',', '')}` : '';
        
        // MRP (strikethrough price)
        const mrpText = await card.locator('.a-price[data-a-strike="true"] .a-offscreen, .a-text-price .a-offscreen').first()
          .innerText({ timeout: 2000 }).catch(() => '');
        const mrp = mrpText || '';
        
        // Image
        const image = await card.locator('img.s-image').first()
          .getAttribute('src').catch(() => '') || '';
        
        // Product URL
        const productUrl = await card.locator('h2 a').first()
          .getAttribute('href').catch(() => '');
        const fullUrl = productUrl ? `https://www.amazon.in${productUrl}` : '';
        
        products.push({
          name: name.trim().substring(0, 200),
          image,
          platform: 'Amazon',
          platformUrl: fullUrl,
          price,
          mrp,
          asin,
          netQuantity: '',
          manufacturer: '',
          countryOfOrigin: '',
          dateOfManufacture: '',
        });
        
        console.log(`   ${i + 1}. ${name.trim().substring(0, 50)} | ${price || 'N/A'}`);
        
      } catch (err) {
        // Continue to next card
      }
    }
    
    console.log(`   ✓ Scraped ${products.length} products from Amazon`);
    
  } catch (error) {
    console.error(`   ✗ Amazon scraping error: ${error.message}`);
  } finally {
    if (context) await context.close();
  }
  
  return products;
}

/**
 * Search Flipkart using Playwright
 */
async function searchFlipkart(keyword, limit = 10) {
  const products = [];
  let context = null;
  
  try {
    console.log(`🔍 Searching Flipkart for: ${keyword}`);
    
    const browser = await getBrowser();
    context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
      locale: 'en-IN',
      timezoneId: 'Asia/Kolkata',
    });
    
    const page = await context.newPage();
    
    // Go to Flipkart search
    const searchUrl = `https://www.flipkart.com/search?q=${encodeURIComponent(keyword)}`;
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(2000);
    
    // Close login popup if it appears
    try {
      const closeBtn = page.locator('button._2KpZ6l._2doB4z');
      if (await closeBtn.isVisible({ timeout: 3000 })) {
        await closeBtn.click();
      }
    } catch (e) {
      // No popup
    }
    
    // Wait for products - Flipkart has different layouts
    const productSelectors = [
      '[data-id]._1AtVbE',
      '._1xHGtK._373qXS',
      '._2kHMtA',
      '._4ddWXP',
      'div._1AtVbE',
    ];
    
    let cards = [];
    for (const selector of productSelectors) {
      try {
        await page.waitForSelector(selector, { timeout: 5000 });
        cards = await page.locator(selector).all();
        if (cards.length > 0) break;
      } catch (e) {
        continue;
      }
    }
    
    if (cards.length === 0) {
      console.log('   → No Flipkart search results found');
      await context.close();
      return products;
    }
    
    console.log(`   → Found ${cards.length} product cards on Flipkart`);
    
    for (let i = 0; i < Math.min(cards.length, limit); i++) {
      try {
        const card = cards[i];
        
        // Product name - try multiple selectors
        const name = await card.locator('._4rR01T, .s1Q9rs, .IRpwTa, a.wjcEIp, ._2WkVRV').first()
          .innerText({ timeout: 3000 }).catch(() => '');
        
        if (!name) continue;
        
        // Price
        const priceText = await card.locator('._30jeq3, ._1_WHN1').first()
          .innerText({ timeout: 2000 }).catch(() => '');
        const price = priceText || '';
        
        // MRP
        const mrpText = await card.locator('._3I9_wc, ._27UcVY').first()
          .innerText({ timeout: 2000 }).catch(() => '');
        const mrp = mrpText || '';
        
        // Image
        const image = await card.locator('img._396cs4, img._2r_T1I, img._3kidJX').first()
          .getAttribute('src').catch(() => '') || '';
        
        // Product URL
        const productUrl = await card.locator('a._1fQZEK, a.s1Q9rs, a._2rpwqI, a.CGtC98').first()
          .getAttribute('href').catch(() => '');
        const fullUrl = productUrl ? `https://www.flipkart.com${productUrl}` : '';
        
        products.push({
          name: name.trim().substring(0, 200),
          image,
          platform: 'Flipkart',
          platformUrl: fullUrl,
          price,
          mrp,
          netQuantity: '',
          manufacturer: '',
          countryOfOrigin: '',
          dateOfManufacture: '',
        });
        
        console.log(`   ${i + 1}. ${name.trim().substring(0, 50)} | ${price || 'N/A'}`);
        
      } catch (err) {
        // Continue to next card
      }
    }
    
    console.log(`   ✓ Scraped ${products.length} products from Flipkart`);
    
  } catch (error) {
    console.error(`   ✗ Flipkart scraping error: ${error.message}`);
  } finally {
    if (context) await context.close();
  }
  
  return products;
}

/**
 * Search Zepto using Playwright
 */
async function searchZepto(keyword, limit = 10, pincode = '400001') {
  const products = [];
  let context = null;
  
  try {
    console.log(`🔍 Searching Zepto for: ${keyword} (pincode: ${pincode})`);
    
    const browser = await getBrowser();
    context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
      locale: 'en-IN',
      timezoneId: 'Asia/Kolkata',
    });
    
    const page = await context.newPage();
    
    // Go to Zepto homepage first
    console.log('   → Navigating to Zepto...');
    await page.goto('https://www.zeptonow.com/', { 
      waitUntil: 'domcontentloaded',
      timeout: 45000 
    });
    await page.waitForTimeout(3000);
    
    // Handle pincode popup if it appears
    try {
      const pincodeInput = page.locator('input[placeholder*="pincode"], input[placeholder*="Pincode"], input[type="tel"][maxlength="6"]');
      if (await pincodeInput.isVisible({ timeout: 5000 })) {
        await pincodeInput.fill(pincode);
        await pincodeInput.press('Enter');
        await page.waitForTimeout(4000);
        console.log(`   → Set pincode: ${pincode}`);
      }
    } catch (e) {
      console.log('   → No pincode popup or already set');
    }
    
    // Navigate to search
    const searchUrl = `https://www.zeptonow.com/search?query=${encodeURIComponent(keyword)}`;
    console.log(`   → Searching: ${searchUrl}`);
    await page.goto(searchUrl, { 
      waitUntil: 'networkidle',
      timeout: 60000 
    });
    await page.waitForTimeout(5000);
    
    // Wait for products to load
    try {
      await page.waitForSelector('[data-testid="product-card"], .product-card, [class*="ProductCard"]', { 
        timeout: 20000 
      });
    } catch (e) {
      console.log('   → No products found on Zepto (might be location issue)');
      await context.close();
      return products;
    }
    
    // Get all product cards
    const cards = await page.locator('[data-testid="product-card"], .product-card, [class*="ProductCard"]').all();
    console.log(`   → Found ${cards.length} product cards on Zepto`);
    
    for (let i = 0; i < Math.min(cards.length, limit); i++) {
      try {
        const card = cards[i];
        
        // Extract product data
        const name = await card.locator('[data-testid="product-name"], .product-name, h3, [class*="title"], [class*="Name"]')
          .first().innerText({ timeout: 3000 }).catch(() => '');
        
        if (!name) continue;
        
        const price = await card.locator('[data-testid="product-price"], [class*="price"]:not([class*="mrp"]), .discounted-price, [class*="SellingPrice"]')
          .first().innerText({ timeout: 3000 }).catch(() => '');
        
        const mrp = await card.locator('[data-testid="product-mrp"], .mrp, [class*="strike"], del, s, [class*="Mrp"]')
          .first().innerText({ timeout: 3000 }).catch(() => '');
        
        const netQuantity = await card.locator('[data-testid="product-weight"], .weight, [class*="qty"], [class*="unit"], [class*="Quantity"]')
          .first().innerText({ timeout: 3000 }).catch(() => '');
        
        // Get image URL
        const image = await card.locator('img').first().getAttribute('src').catch(() => '');
        
        // Get product link
        const link = await card.locator('a').first().getAttribute('href').catch(() => '');
        const fullUrl = link && !link.startsWith('http') ? `https://www.zeptonow.com${link}` : link || '';
        
        products.push({
          name: name.trim().substring(0, 200),
          image: image || '',
          platform: 'Zepto',
          platformUrl: fullUrl,
          price: price.trim() || '',
          mrp: mrp.trim() || '',
          netQuantity: netQuantity.trim() || '',
          manufacturer: '',
          countryOfOrigin: '',
          dateOfManufacture: '',
          pincode,
        });
        
        console.log(`   ${i + 1}. ${name.trim().substring(0, 50)} | ${price}`);
        
      } catch (err) {
        // Continue to next card
      }
    }
    
    console.log(`   ✓ Scraped ${products.length} products from Zepto`);
    
  } catch (error) {
    console.error(`   ✗ Zepto scraping error: ${error.message}`);
  } finally {
    if (context) await context.close();
  }
  
  return products;
}

/**
 * Get detailed product info from product page (for Legal Metrology compliance)
 */
async function getProductDetails(platformUrl) {
  let context = null;
  
  try {
    console.log(`📋 Fetching details from: ${platformUrl.substring(0, 60)}...`);
    
    const browser = await getBrowser();
    context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
    });
    
    const page = await context.newPage();
    await page.goto(platformUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(2000);
    
    const details = {
      manufacturer: '',
      countryOfOrigin: '',
      netQuantity: '',
      dateOfManufacture: '',
      fssaiLicense: '',
      packerDetails: '',
      importerDetails: '',
    };
    
    if (platformUrl.includes('amazon.in')) {
      // Amazon India product details extraction
      
      // Try product details table
      const detailRows = await page.locator('#productDetails_detailBullets_sections1 tr, #productDetails_techSpec_section_1 tr, .a-normal tr').all();
      
      for (const row of detailRows) {
        const label = (await row.locator('th, td:first-child').innerText().catch(() => '')).toLowerCase();
        const value = await row.locator('td:last-child').innerText().catch(() => '');
        
        if (label.includes('manufacturer') || label.includes('brand')) details.manufacturer = value.trim();
        if (label.includes('country') && label.includes('origin')) details.countryOfOrigin = value.trim();
        if (label.includes('net quantity') || label.includes('product dimensions') || label.includes('item weight')) {
          details.netQuantity = details.netQuantity || value.trim();
        }
        if (label.includes('packer') || label.includes('packed by')) details.packerDetails = value.trim();
        if (label.includes('importer') || label.includes('imported by')) details.importerDetails = value.trim();
        if (label.includes('fssai') || label.includes('license')) details.fssaiLicense = value.trim();
      }
      
      // Also check feature bullets
      const bullets = await page.locator('#feature-bullets li span').allInnerTexts().catch(() => []);
      for (const bullet of bullets) {
        const lower = bullet.toLowerCase();
        if (lower.includes('net') && (lower.includes('g') || lower.includes('ml') || lower.includes('kg') || lower.includes('l'))) {
          details.netQuantity = details.netQuantity || bullet.trim();
        }
        if (lower.includes('manufactured by') || lower.includes('made by')) {
          details.manufacturer = details.manufacturer || bullet.replace(/manufactured by|made by/gi, '').trim();
        }
      }
      
      // Check important information section
      const importantInfo = await page.locator('#important-information').innerText().catch(() => '');
      if (importantInfo) {
        if (importantInfo.toLowerCase().includes('country of origin')) {
          const match = importantInfo.match(/country of origin[:\s]*([^\n,]+)/i);
          if (match) details.countryOfOrigin = details.countryOfOrigin || match[1].trim();
        }
      }
      
    } else if (platformUrl.includes('flipkart.com')) {
      // Flipkart product details extraction
      
      // Close login popup if present
      try {
        const closeBtn = page.locator('button._2KpZ6l._2doB4z');
        if (await closeBtn.isVisible({ timeout: 2000 })) {
          await closeBtn.click();
        }
      } catch (e) {}
      
      // Try specifications table
      const specRows = await page.locator('._14cfVK tr, .X3BRps tr').all();
      
      for (const row of specRows) {
        const cells = await row.locator('td').allInnerTexts();
        if (cells.length >= 2) {
          const label = cells[0].toLowerCase();
          const value = cells[1];
          
          if (label.includes('manufacturer') || label.includes('brand')) details.manufacturer = value.trim();
          if (label.includes('country')) details.countryOfOrigin = value.trim();
          if (label.includes('net quantity') || label.includes('weight') || label.includes('volume')) {
            details.netQuantity = details.netQuantity || value.trim();
          }
          if (label.includes('packer')) details.packerDetails = value.trim();
          if (label.includes('importer')) details.importerDetails = value.trim();
          if (label.includes('fssai')) details.fssaiLicense = value.trim();
        }
      }
    }
    
    const extractedFields = Object.keys(details).filter(k => details[k]);
    console.log(`   → Extracted: ${extractedFields.length > 0 ? extractedFields.join(', ') : 'No details found'}`);
    
    return details;
    
  } catch (error) {
    console.error(`   ✗ Details extraction error: ${error.message}`);
    return null;
  } finally {
    if (context) await context.close();
  }
}

/**
 * Main scraping function - REAL SCRAPING ONLY
 */
async function scrapeProducts(keyword, platforms = ['Amazon', 'Flipkart'], limitPerPlatform = 5) {
  console.log(`\n🚀 Starting REAL scrape for "${keyword}" on ${platforms.join(', ')}`);
  console.log(`   Limit: ${limitPerPlatform} products per platform`);
  console.log(`   Mode: PRODUCTION (no simulated data)\n`);
  
  let allProducts = [];
  
  for (const platform of platforms) {
    let products = [];
    
    try {
      if (platform === 'Amazon') {
        products = await searchAmazon(keyword, limitPerPlatform);
      } else if (platform === 'Flipkart') {
        products = await searchFlipkart(keyword, limitPerPlatform);
      } else if (platform === 'Zepto') {
        products = await searchZepto(keyword, limitPerPlatform);
      }
      
      // Small delay between platforms
      await delay(1000);
      
    } catch (error) {
      console.error(`   ✗ ${platform} scraping failed: ${error.message}`);
    }
    
    if (products.length === 0) {
      console.log(`   ⚠ No products found on ${platform} - site may be blocking or no results`);
    }
    
    allProducts = allProducts.concat(products);
  }
  
  console.log(`\n✅ Total products scraped: ${allProducts.length}`);
  console.log(`   Note: Products need compliance checking after scraping\n`);
  
  return allProducts;
}

// Cleanup on process exit
process.on('exit', async () => {
  await closeBrowser();
});

process.on('SIGINT', async () => {
  await closeBrowser();
  process.exit();
});

module.exports = {
  searchAmazon,
  searchFlipkart,
  searchZepto,
  getProductDetails,
  scrapeProducts,
  closeBrowser,
};
