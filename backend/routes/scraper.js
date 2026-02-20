const express = require('express');
const router = express.Router();
const Scan = require('../models/Scan');
const Product = require('../models/Product');
const ProductHistory = require('../models/ProductHistory');
const { protect, optionalAuth } = require('../middleware/auth');
const { processProductImage } = require('../services/ocr');
const { checkCompliance } = require('../services/complianceEngine');
const stringSimilarity = require('string-similarity');

// Use batch scraper functions (proven to work)
const { 
  scrapeAmazonIndia, 
  scrapeFlipkart, 
  scrapeBigBasket, 
  scrapeBlinkit,
  scrapeSwiggyInstamart,
  scrapeNykaa,
  scrapeZepto
} = require('../scripts/batchScraper');

// ============================================================================
// FUZZY SEARCH HELPER - Finds close matches even with typos
// ============================================================================
const FRESHNESS_THRESHOLD_DAYS = 7; // Products older than this are "stale"

// Tokenize product name into meaningful words (3+ chars)
function tokenizeName(name) {
  return name.toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')  // Remove special chars
    .split(/\s+/)
    .filter(word => word.length >= 3);  // Only words 3+ chars
}

// Check if any word in product name matches keyword (with typo tolerance)
function getWordSimilarity(keyword, productName, threshold = 0.7) {
  const keywordLower = keyword.toLowerCase();
  const tokens = tokenizeName(productName);
  
  if (tokens.length === 0) return 0;
  
  // Check exact substring match first (highest priority)
  if (productName.toLowerCase().includes(keywordLower)) {
    return 100;
  }
  
  // Find best matching word in product name
  let bestScore = 0;
  for (const token of tokens) {
    const similarity = stringSimilarity.compareTwoStrings(keywordLower, token);
    if (similarity > bestScore) {
      bestScore = similarity;
    }
  }
  
  return bestScore >= threshold ? Math.round(bestScore * 100) : 0;
}

async function fuzzySearchProducts(keyword, platforms, threshold = 0.7) {
  const freshDate = new Date(Date.now() - FRESHNESS_THRESHOLD_DAYS * 24 * 60 * 60 * 1000);
  
  // Get all fresh products from requested platforms
  const allProducts = await Product.find({
    platform: { $in: platforms },
    scannedAt: { $gt: freshDate }
  }).select('name productId platform complianceScore scannedAt status');
  
  if (allProducts.length === 0) {
    return { matches: [], needsLiveScrape: true, reason: 'no_fresh_products' };
  }
  
  // Check each product for fuzzy match
  const matches = [];
  for (const product of allProducts) {
    const similarity = getWordSimilarity(keyword, product.name, threshold);
    if (similarity > 0) {
      matches.push({
        ...product.toObject(),
        similarity
      });
    }
  }
  
  // Sort by similarity (best match first)
  matches.sort((a, b) => b.similarity - a.similarity);
  
  return {
    matches,
    needsLiveScrape: matches.length === 0,
    reason: matches.length === 0 ? 'no_matches' : null,
    bestMatch: matches[0]?.similarity || 0
  };
}

// @desc    Start a new scan job - checks DB first, then live scrapes if needed
// @route   POST /api/scraper/scan
// @access  Private (or Public for demo)
router.post('/scan', optionalAuth, async (req, res) => {
  try {
    const { keyword, platforms: rawPlatforms = ['Amazon', 'Flipkart'], limit = 5, forceLive = false } = req.body;

    if (!keyword) {
      return res.status(400).json({
        success: false,
        message: 'Search keyword is required'
      });
    }

    // Normalize platform names
    const platformMap = { 
      'amazon': 'Amazon', 
      'flipkart': 'Flipkart', 
      'zepto': 'Zepto', 
      'meesho': 'Meesho',
      'bigbasket': 'BigBasket',
      'blinkit': 'Blinkit',
      'swiggy': 'Swiggy',
      'nykaa': 'Nykaa',
      'other': 'Other' 
    };
    const platforms = rawPlatforms.map(p => platformMap[p.toLowerCase()] || p);

    // STEP 1: Check if we have FRESH products in DB (with fuzzy matching)
    if (!forceLive) {
      // Try fuzzy matching first (handles typos like "brittania" → "Britannia")
      const fuzzyResult = await fuzzySearchProducts(keyword, platforms, 0.7); // 70% threshold
      
      if (fuzzyResult.matches.length > 0) {
        const bestSimilarity = fuzzyResult.bestMatch;
        console.log(`📦 Fuzzy match found: ${fuzzyResult.matches.length} products (${bestSimilarity}% similarity)`);
        
        // Use fuzzy matches directly (already sorted by similarity)
        // Take only the top matches and get their full details
        const topMatches = fuzzyResult.matches.slice(0, limit * platforms.length);
        const productIds = topMatches.map(m => m.productId).filter(id => id != null);
        
        if (productIds.length === 0) {
          console.log('⚠️ No valid productIds found - using direct matches');
          // Return fuzzy matches directly if no valid productIds
          return res.status(200).json({
            success: true,
            data: {
              scanId: null,
              keyword,
              platforms,
              status: 'completed',
              source: 'database',
              productsFound: topMatches.length,
              message: `Found ${topMatches.length} products (${bestSimilarity}% match)`,
              products: topMatches,
              fuzzyMatch: { similarity: bestSimilarity, staleCount: 0, isFuzzy: bestSimilarity < 100 }
            }
          });
        }
        
        // Create a map of similarities to preserve them
        const similarityMap = new Map(topMatches.map(m => [m.productId, m.similarity]));
        
        const existingProducts = await Product.find({
          productId: { $in: productIds }
        });
        
        // Add similarity back and sort by it
        const productsWithSimilarity = existingProducts.map(p => ({
          ...p.toObject(),
          similarity: similarityMap.get(p.productId) || 0
        }));
        productsWithSimilarity.sort((a, b) => b.similarity - a.similarity);
        
        // Check if any products are stale and need refresh
        const staleProducts = existingProducts.filter(p => 
          Product.isProductStale(p.scannedAt, FRESHNESS_THRESHOLD_DAYS)
        );
        
        if (staleProducts.length > 0) {
          console.log(`⚠️ ${staleProducts.length} products are stale (>${FRESHNESS_THRESHOLD_DAYS} days old)`);
        }
        
        return res.status(200).json({
          success: true,
          data: {
            scanId: null,
            keyword,
            platforms,
            status: 'completed',
            source: 'database',
            productsFound: productsWithSimilarity.length,
            message: `Found ${productsWithSimilarity.length} products (${bestSimilarity}% match${staleProducts.length > 0 ? `, ${staleProducts.length} stale` : ''})`,
            products: productsWithSimilarity,
            fuzzyMatch: {
              similarity: bestSimilarity,
              staleCount: staleProducts.length,
              isFuzzy: bestSimilarity < 100
            }
          }
        });
      }
      
      // Fallback: Try exact regex search for fresh products only
      const searchRegex = new RegExp(keyword.split(' ').join('|'), 'i');
      const freshDate = new Date(Date.now() - FRESHNESS_THRESHOLD_DAYS * 24 * 60 * 60 * 1000);
      
      const existingProducts = await Product.find({
        $and: [
          { name: { $regex: searchRegex } },
          { platform: { $in: platforms } },
          { scannedAt: { $gt: freshDate } } // Only fresh products
        ]
      }).limit(limit * platforms.length).sort({ scannedAt: -1 });

      if (existingProducts.length > 0) {
        console.log(`📦 Found ${existingProducts.length} fresh cached products for "${keyword}"`);
        
        return res.status(200).json({
          success: true,
          data: {
            scanId: null,
            keyword,
            platforms,
            status: 'completed',
            source: 'database',
            productsFound: existingProducts.length,
            message: `Found ${existingProducts.length} fresh products in database`,
            products: existingProducts,
            fuzzyMatch: { similarity: 100, staleCount: 0, isFuzzy: false }
          }
        });
      }
      
      console.log(`⚠️ No fresh matches for "${keyword}" - triggering live scraping`);
    }

    // STEP 2: No cached data - create scan job for live scraping
    console.log(`🔍 No cached products for "${keyword}" - starting live scrape...`);
    
    const scan = await Scan.create({
      keyword,
      platforms,
      status: 'running',
      userId: req.user?._id,
      startedAt: new Date()
    });

    // Run scraping in background
    processScan(scan._id, keyword, platforms, limit).catch(err => {
      console.error('Background scan error:', err);
    });

    res.status(201).json({
      success: true,
      data: {
        scanId: scan._id,
        keyword,
        platforms,
        status: 'running',
        source: 'live',
        message: 'No cached data - live scraping started. Products will appear shortly.'
      }
    });
  } catch (error) {
    console.error('Start scan error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// Background function to process scan
async function processScan(scanId, keyword, platforms, limitPerPlatform) {
  const SCRAPE_TIMEOUT = 60000; // 60 seconds max for scraping
  
  try {
    console.log(`\n📡 Processing scan ${scanId} for "${keyword}"...`);
    console.log(`   Platforms: ${platforms.join(', ')}`);
    console.log(`   Limit: ${limitPerPlatform} per platform`);
    
    // Scrape products with timeout using batch scraper functions
    let scrapedProducts = [];
    try {
      const scrapePromise = (async () => {
        const allProducts = [];
        
        for (const platform of platforms) {
          try {
            let products = [];
            
            if (platform === 'Amazon') {
              products = await scrapeAmazonIndia(keyword, limitPerPlatform);
            } else if (platform === 'Flipkart') {
              products = await scrapeFlipkart(keyword, limitPerPlatform);
            } else if (platform === 'BigBasket') {
              products = await scrapeBigBasket(keyword, limitPerPlatform);
            } else if (platform === 'Blinkit') {
              products = await scrapeBlinkit(keyword, limitPerPlatform);
            } else if (platform === 'Swiggy') {
              products = await scrapeSwiggyInstamart(keyword, limitPerPlatform);
            } else if (platform === 'Nykaa') {
              products = await scrapeNykaa(keyword, limitPerPlatform);
            } else if (platform === 'Zepto') {
              products = await scrapeZepto(keyword, limitPerPlatform, '110001'); // Default pincode Delhi
            }
            
            allProducts.push(...products);
            
          } catch (err) {
            console.error(`   ✗ ${platform} scraping failed:`, err.message);
          }
        }
        
        return allProducts;
      })();
      
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Scraping timeout')), SCRAPE_TIMEOUT)
      );
      
      scrapedProducts = await Promise.race([scrapePromise, timeoutPromise]);
    } catch (timeoutErr) {
      console.log(`⚠ Scraping timed out after ${SCRAPE_TIMEOUT/1000}s`);
      await Scan.findByIdAndUpdate(scanId, {
        status: 'completed',
        completedAt: new Date(),
        productsFound: 0,
        errorMessage: `Scraping timed out - please try again with fewer platforms or a simpler keyword`
      });
      return;
    }
    
    if (scrapedProducts.length === 0) {
      await Scan.findByIdAndUpdate(scanId, {
        status: 'completed',
        completedAt: new Date(),
        productsFound: 0,
        productsProcessed: 0,
        errorMessage: 'No products found - sites may be blocking or no results for this keyword'
      });
      console.log(`⚠ Scan ${scanId} completed with 0 products`);
      return;
    }
    
    let compliantCount = 0;
    let nonCompliantCount = 0;
    let warningCount = 0;
    let totalScore = 0;
    let savedCount = 0;
    let duplicateCount = 0;
    
    // Process each scraped product (batchScraper already includes compliance)
    for (const productData of scrapedProducts) {
      try {
        // Generate unique productId
        const productId = Product.generateProductId(
          productData.platform, 
          productData.name, 
          productData.platformUrl || ''
        );
        
        // Check if already exists
        const existing = await Product.findOne({ productId });
        if (existing) {
          console.log(`   ⏭ Skip duplicate: ${productData.name.substring(0, 30)}...`);
          duplicateCount++;
          // Still count existing product's stats
          totalScore += existing.complianceScore || 0;
          if (existing.status === 'compliant') compliantCount++;
          else if (existing.status === 'non-compliant') nonCompliantCount++;
          else if (existing.status === 'warning') warningCount++;
          continue;
        }
        
        // Batch scraper products already have compliance scores
        // Just run checkCompliance to ensure consistency
        const complianceResult = checkCompliance(productData);
        
        // Get existing product for history tracking
        const existingForHistory = await Product.findOne({ productId });
        
        // Upsert product with freshness tracking
        const updatedProduct = await Product.findOneAndUpdate(
          { productId },
          {
            ...productData,
            productId,
            ...complianceResult,
            scanId,
            scannedAt: new Date(),
            lastUpdated: new Date(),
            scrapedMethod: 'live', // Mark as live-scraped
            expiresAt: new Date(Date.now() + FRESHNESS_THRESHOLD_DAYS * 24 * 60 * 60 * 1000), // Reset TTL
            isStale: false
          },
          { upsert: true, new: true }
        );
        
        // Track history change
        try {
          await ProductHistory.recordChange(existingForHistory, updatedProduct, existingForHistory ? 'updated' : 'created');
        } catch (histErr) {
          console.log(`   ⚠ History tracking failed: ${histErr.message}`);
        }
        
        savedCount++;
        
        // Update counts
        totalScore += complianceResult.complianceScore;
        if (complianceResult.status === 'compliant') compliantCount++;
        else if (complianceResult.status === 'non-compliant') nonCompliantCount++;
        else if (complianceResult.status === 'warning') warningCount++;
        
        console.log(`   ✓ ${productData.name.substring(0, 40)} → Score: ${complianceResult.complianceScore}% (${complianceResult.status})`);
        
      } catch (err) {
        console.error(`   ✗ Error processing product: ${err.message}`);
      }
    }
    
    const totalProcessed = savedCount + duplicateCount;
    
    // Update scan with final stats
    await Scan.findByIdAndUpdate(scanId, {
      status: 'completed',
      completedAt: new Date(),
      productsFound: scrapedProducts.length,
      productsProcessed: totalProcessed,
      compliantCount,
      nonCompliantCount,
      warningCount,
      averageScore: totalProcessed > 0 ? Math.round(totalScore / totalProcessed) : 0
    });
    
    console.log(`✅ Scan ${scanId} completed: ${savedCount} new, ${duplicateCount} duplicates skipped`);
    
  } catch (error) {
    console.error(`❌ Scan ${scanId} failed:`, error);
    await Scan.findByIdAndUpdate(scanId, {
      status: 'failed',
      errorMessage: error.message,
      completedAt: new Date()
    });
  }
}

// @desc    Get scan job status
// @route   GET /api/scraper/scan/:id
// @access  Public
router.get('/scan/:id', optionalAuth, async (req, res) => {
  try {
    const scan = await Scan.findById(req.params.id);

    if (!scan) {
      return res.status(404).json({
        success: false,
        message: 'Scan job not found'
      });
    }

    // If scan is completed, also return the products
    let products = [];
    if (scan.status === 'completed' && req.query.includeProducts !== 'false') {
      products = await Product.find({ scanId: req.params.id })
        .sort({ scannedAt: -1 })
        .limit(50);
    }

    res.json({
      success: true,
      data: {
        ...scan.toObject(),
        products: products
      }
    });
  } catch (error) {
    console.error('Get scan error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @desc    Add scraped product (called by your scraper)
// @route   POST /api/scraper/product
// @access  Private
router.post('/product', protect, async (req, res) => {
  try {
    const {
      scanId,
      name,
      imageUrl,
      imageUrls,
      platform,
      platformUrl,
      price,
      // Pre-extracted fields (if your scraper extracts them)
      mrp,
      netQuantity,
      manufacturer,
      countryOfOrigin,
      dateOfManufacture,
      // Option to skip OCR if fields already extracted
      skipOcr = false
    } = req.body;

    let extractedFields = {
      mrp,
      netQuantity,
      manufacturer,
      countryOfOrigin,
      dateOfManufacture
    };

    let ocrData = { rawText: '', confidence: 0 };

    // Run OCR if needed and image available
    if (!skipOcr && (imageUrl || (imageUrls && imageUrls.length > 0))) {
      try {
        const images = imageUrls || [imageUrl];
        const { processMultipleImages } = require('../services/ocr');
        const ocrResult = await processMultipleImages(images);
        
        // Merge OCR extracted fields with provided fields (provided fields take priority)
        extractedFields = {
          ...ocrResult.extractedFields,
          ...Object.fromEntries(
            Object.entries(extractedFields).filter(([_, v]) => v)
          )
        };
        ocrData = ocrResult.ocrData;
      } catch (ocrError) {
        console.error('OCR processing failed:', ocrError);
        // Continue with provided fields even if OCR fails
      }
    }

    // Prepare product data
    const productData = {
      name,
      image: imageUrl || (imageUrls && imageUrls[0]) || '',
      platform: platform || 'Other',
      platformUrl,
      price,
      ...extractedFields,
      scanId,
      extractedFields: {
        raw: extractedFields,
        confidence: ocrData.confidence,
        ocrText: ocrData.rawText
      }
    };

    // Run compliance check
    const complianceResult = checkCompliance(productData);

    // Create product
    const product = await Product.create({
      ...productData,
      ...complianceResult
    });

    // Update scan statistics if scanId provided
    if (scanId) {
      await Scan.findByIdAndUpdate(scanId, {
        $inc: {
          productsProcessed: 1,
          compliantCount: complianceResult.status === 'compliant' ? 1 : 0,
          nonCompliantCount: complianceResult.status === 'non-compliant' ? 1 : 0,
          warningCount: complianceResult.status === 'warning' ? 1 : 0
        }
      });
    }

    res.status(201).json({
      success: true,
      data: product
    });
  } catch (error) {
    console.error('Add product error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
});

// @desc    Complete a scan job
// @route   PUT /api/scraper/scan/:id/complete
// @access  Private
router.put('/scan/:id/complete', protect, async (req, res) => {
  try {
    const scan = await Scan.findById(req.params.id);

    if (!scan) {
      return res.status(404).json({
        success: false,
        message: 'Scan job not found'
      });
    }

    // Get stats for this scan
    const products = await Product.find({ scanId: scan._id });
    const totalScore = products.reduce((sum, p) => sum + p.complianceScore, 0);

    scan.status = 'completed';
    scan.completedAt = new Date();
    scan.productsFound = products.length;
    scan.averageScore = products.length > 0 ? Math.round(totalScore / products.length) : 0;
    
    await scan.save();

    res.json({
      success: true,
      data: scan
    });
  } catch (error) {
    console.error('Complete scan error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @desc    Get all scans
// @route   GET /api/scraper/scans
// @access  Public
router.get('/scans', optionalAuth, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [scans, total] = await Promise.all([
      Scan.find()
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .lean(),
      Scan.countDocuments()
    ]);

    res.json({
      success: true,
      data: scans,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    console.error('Get scans error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @desc    Batch scrape products from e-commerce platforms
// @route   POST /api/scraper/batch
// @access  Private (or Public for demo)
router.post('/batch', optionalAuth, async (req, res) => {
  try {
    const { 
      platform = 'bigbasket', 
      search = 'packaged snacks', 
      pincode = '400001', 
      limit = 20 
    } = req.body;

    console.log(`\n🔄 Batch scrape request: platform=${platform}, search="${search}", limit=${limit}`);

    // Import batch scraper functions
    const { 
      scrapeBigBasket, 
      scrapeBlinkit, 
      scrapeAmazon, 
      scrapeFlipkart,
      processAndSaveProducts 
    } = require('../scripts/batchScraper');

    // Create scan record
    const platformName = platform.charAt(0).toUpperCase() + platform.slice(1);
    const scan = await Scan.create({
      keyword: search,
      platforms: platform === 'all' ? ['BigBasket', 'Blinkit', 'Amazon', 'Flipkart'] : [platformName],
      status: 'running',
      userId: req.user?._id,
      startedAt: new Date(),
    });

    // Return immediately and process in background
    res.status(202).json({
      success: true,
      data: {
        scanId: scan._id,
        status: 'running',
        message: `Batch scraping started for "${search}" on ${platform}. This may take a few minutes.`,
        platform,
        search,
        limit,
      }
    });

    // Run batch scraper in background
    (async () => {
      try {
        let allProducts = [];

        if (platform === 'bigbasket' || platform === 'all') {
          const products = await scrapeBigBasket(search, pincode, limit);
          allProducts.push(...products);
        }

        if (platform === 'blinkit' || platform === 'all') {
          const products = await scrapeBlinkit(search, pincode, limit);
          allProducts.push(...products);
        }

        if (platform === 'amazon' || platform === 'all') {
          const products = await scrapeAmazon(search, limit);
          allProducts.push(...products);
        }

        if (platform === 'flipkart' || platform === 'all') {
          const products = await scrapeFlipkart(search, limit);
          allProducts.push(...products);
        }

        if (allProducts.length > 0) {
          const result = await processAndSaveProducts(allProducts, scan._id);
          
          await Scan.findByIdAndUpdate(scan._id, {
            status: 'completed',
            completedAt: new Date(),
            productsFound: result.total,
            productsProcessed: result.total,
            compliantCount: result.compliantCount,
            nonCompliantCount: result.nonCompliantCount,
            warningCount: result.warningCount,
            averageScore: result.averageScore,
          });

          console.log(`✅ Batch scrape ${scan._id} completed: ${result.total} products`);
        } else {
          await Scan.findByIdAndUpdate(scan._id, {
            status: 'completed',
            completedAt: new Date(),
            productsFound: 0,
            errorMessage: 'No products found - sites may be blocking or search has no results',
          });
          console.log(`⚠️ Batch scrape ${scan._id} completed with 0 products`);
        }

      } catch (error) {
        console.error(`❌ Batch scrape ${scan._id} failed:`, error);
        await Scan.findByIdAndUpdate(scan._id, {
          status: 'failed',
          completedAt: new Date(),
          errorMessage: error.message,
        });
      }
    })();

  } catch (error) {
    console.error('Batch scrape error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message,
    });
  }
});

// @desc    Get database statistics
// @route   GET /api/scraper/stats
// @access  Public
router.get('/stats', optionalAuth, async (req, res) => {
  try {
    const [totalProducts, scans, platformStats] = await Promise.all([
      Product.countDocuments(),
      Scan.find().sort({ createdAt: -1 }).limit(5).lean(),
      Product.aggregate([
        {
          $group: {
            _id: '$platform',
            count: { $sum: 1 },
            avgScore: { $avg: '$complianceScore' },
            compliant: { $sum: { $cond: [{ $eq: ['$status', 'compliant'] }, 1, 0] } },
            nonCompliant: { $sum: { $cond: [{ $eq: ['$status', 'non-compliant'] }, 1, 0] } },
          }
        }
      ])
    ]);

    res.json({
      success: true,
      data: {
        totalProducts,
        recentScans: scans,
        platformStats,
      }
    });
  } catch (error) {
    console.error('Stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

module.exports = router;
