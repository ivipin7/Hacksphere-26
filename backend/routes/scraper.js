const express = require('express');
const router = express.Router();
const Scan = require('../models/Scan');
const Product = require('../models/Product');
const { protect, optionalAuth } = require('../middleware/auth');
const { processProductImage } = require('../services/ocr');
const { checkCompliance } = require('../services/complianceEngine');
const { scrapeProducts } = require('../services/scraper');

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
    const platformMap = { 'amazon': 'Amazon', 'flipkart': 'Flipkart', 'zepto': 'Zepto', 'meesho': 'Meesho', 'other': 'Other' };
    const platforms = rawPlatforms.map(p => platformMap[p.toLowerCase()] || p);

    // STEP 1: Check if we have existing products in DB for this keyword
    if (!forceLive) {
      const searchRegex = new RegExp(keyword.split(' ').join('|'), 'i');
      const existingProducts = await Product.find({
        $and: [
          { name: { $regex: searchRegex } },
          { platform: { $in: platforms } }
        ]
      }).limit(limit * platforms.length).sort({ scannedAt: -1 });

      if (existingProducts.length > 0) {
        console.log(`📦 Found ${existingProducts.length} cached products for "${keyword}"`);
        
        // Return cached results immediately (no scan job needed)
        return res.status(200).json({
          success: true,
          data: {
            scanId: null,
            keyword,
            platforms,
            status: 'completed',
            source: 'database',
            productsFound: existingProducts.length,
            message: `Found ${existingProducts.length} products in database`,
            products: existingProducts
          }
        });
      }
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
  try {
    console.log(`\n📡 Processing scan ${scanId} for "${keyword}"...`);
    
    // Scrape products from e-commerce sites (REAL SCRAPING)
    const scrapedProducts = await scrapeProducts(keyword, platforms, limitPerPlatform);
    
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
    
    // Import getProductDetails for fetching compliance info
    const { getProductDetails } = require('../services/scraper');
    
    // Process each scraped product
    for (const productData of scrapedProducts) {
      try {
        // Fetch detailed product info from product page for compliance checking
        let detailedInfo = {};
        if (productData.platformUrl) {
          console.log(`   📋 Fetching details for: ${productData.name.substring(0, 40)}...`);
          detailedInfo = await getProductDetails(productData.platformUrl) || {};
        }
        
        // Merge scraped data with detailed info
        const fullProductData = {
          ...productData,
          manufacturer: productData.manufacturer || detailedInfo.manufacturer || '',
          countryOfOrigin: productData.countryOfOrigin || detailedInfo.countryOfOrigin || '',
          netQuantity: productData.netQuantity || detailedInfo.netQuantity || '',
          dateOfManufacture: productData.dateOfManufacture || detailedInfo.dateOfManufacture || '',
          fssaiLicense: productData.fssaiLicense || detailedInfo.fssaiLicense || '',
          packerDetails: productData.packerDetails || detailedInfo.packerDetails || '',
          importerDetails: productData.importerDetails || detailedInfo.importerDetails || '',
        };
        
        // Run compliance check
        const complianceResult = checkCompliance(fullProductData);
        
        // Create product in database
        const product = await Product.create({
          ...fullProductData,
          ...complianceResult,
          scanId,
          scannedAt: new Date()
        });
        
        // Update counts
        totalScore += complianceResult.complianceScore;
        if (complianceResult.status === 'compliant') compliantCount++;
        else if (complianceResult.status === 'non-compliant') nonCompliantCount++;
        else if (complianceResult.status === 'warning') warningCount++;
        
        console.log(`   ✓ ${productData.name.substring(0, 40)} → Score: ${complianceResult.complianceScore} (${complianceResult.status})`);
        
      } catch (err) {
        console.error(`   ✗ Error processing product: ${err.message}`);
      }
    }
    
    // Update scan with final stats
    await Scan.findByIdAndUpdate(scanId, {
      status: 'completed',
      completedAt: new Date(),
      productsFound: scrapedProducts.length,
      productsProcessed: scrapedProducts.length,
      compliantCount,
      nonCompliantCount,
      warningCount,
      averageScore: scrapedProducts.length > 0 ? Math.round(totalScore / scrapedProducts.length) : 0
    });
    
    console.log(`✅ Scan ${scanId} completed: ${scrapedProducts.length} products processed`);
    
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

    res.json({
      success: true,
      data: scan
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
