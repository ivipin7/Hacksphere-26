const express = require('express');
const router = express.Router();
const multer = require('multer');
const { processProductImage, processMultipleImages, extractTextFromImage } = require('../services/ocr');
const { checkCompliance, extractFieldsFromText } = require('../services/complianceEngine');
const { protect, optionalAuth } = require('../middleware/auth');

// Configure multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPEG, PNG, and WebP are allowed.'));
    }
  }
});

// @desc    Extract text from image URL
// @route   POST /api/ocr/extract-url
// @access  Public
router.post('/extract-url', optionalAuth, async (req, res) => {
  try {
    const { imageUrl } = req.body;

    if (!imageUrl) {
      return res.status(400).json({
        success: false,
        message: 'Image URL is required'
      });
    }

    const result = await processProductImage(imageUrl);

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('OCR extract URL error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process image',
      error: error.message
    });
  }
});

// @desc    Extract text from uploaded image
// @route   POST /api/ocr/extract-file
// @access  Public
router.post('/extract-file', optionalAuth, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Image file is required'
      });
    }

    const ocrResult = await extractTextFromImage(req.file.buffer);
    const extractedFields = extractFieldsFromText(ocrResult.text);

    res.json({
      success: true,
      data: {
        extractedFields,
        ocrData: {
          rawText: ocrResult.text,
          confidence: ocrResult.confidence,
          wordsFound: ocrResult.words,
          linesFound: ocrResult.lines
        }
      }
    });
  } catch (error) {
    console.error('OCR extract file error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process image',
      error: error.message
    });
  }
});

// @desc    Process multiple images and extract fields
// @route   POST /api/ocr/extract-multiple
// @access  Public
router.post('/extract-multiple', optionalAuth, async (req, res) => {
  try {
    const { imageUrls } = req.body;

    if (!imageUrls || !Array.isArray(imageUrls) || imageUrls.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Array of image URLs is required'
      });
    }

    const result = await processMultipleImages(imageUrls);

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('OCR extract multiple error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process images',
      error: error.message
    });
  }
});

// @desc    Extract + validate compliance in one request
// @route   POST /api/ocr/analyze
// @access  Public
router.post('/analyze', optionalAuth, async (req, res) => {
  try {
    const { imageUrl, imageUrls, productName } = req.body;

    let ocrResult;
    
    if (imageUrls && Array.isArray(imageUrls) && imageUrls.length > 0) {
      ocrResult = await processMultipleImages(imageUrls);
    } else if (imageUrl) {
      ocrResult = await processProductImage(imageUrl);
    } else {
      return res.status(400).json({
        success: false,
        message: 'Image URL or array of image URLs is required'
      });
    }

    // Add product name if provided
    const productData = {
      name: productName || '',
      ...ocrResult.extractedFields
    };

    // Run compliance check
    const complianceResult = checkCompliance(productData);

    res.json({
      success: true,
      data: {
        extractedFields: ocrResult.extractedFields,
        ocrData: ocrResult.ocrData,
        compliance: complianceResult
      }
    });
  } catch (error) {
    console.error('OCR analyze error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to analyze image',
      error: error.message
    });
  }
});

module.exports = router;
