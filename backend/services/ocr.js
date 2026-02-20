const Tesseract = require('tesseract.js');
const axios = require('axios');
const path = require('path');
const fs = require('fs');
const { extractFieldsFromText } = require('./complianceEngine');

// Cache for worker to improve performance
let worker = null;

/**
 * Initialize Tesseract worker
 */
async function initializeWorker() {
  if (worker) return worker;
  
  worker = await Tesseract.createWorker('eng+hin', 1, {
    logger: m => {
      if (m.status === 'recognizing text') {
        // Progress logging if needed
      }
    }
  });
  
  return worker;
}

/**
 * Download image from URL to buffer
 */
async function downloadImage(imageUrl) {
  try {
    const response = await axios.get(imageUrl, {
      responseType: 'arraybuffer',
      timeout: 30000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });
    return Buffer.from(response.data);
  } catch (error) {
    console.error('Error downloading image:', error.message);
    throw new Error(`Failed to download image: ${error.message}`);
  }
}

/**
 * Extract text from image using OCR
 * @param {string|Buffer} imageSource - Image URL or Buffer
 * @returns {Object} - Extracted text and confidence
 */
async function extractTextFromImage(imageSource) {
  try {
    let imageBuffer;
    
    // If URL, download the image
    if (typeof imageSource === 'string' && imageSource.startsWith('http')) {
      imageBuffer = await downloadImage(imageSource);
    } else if (Buffer.isBuffer(imageSource)) {
      imageBuffer = imageSource;
    } else if (typeof imageSource === 'string') {
      // Assume it's a file path
      imageBuffer = fs.readFileSync(imageSource);
    } else {
      throw new Error('Invalid image source');
    }

    // Initialize worker
    const tesseractWorker = await initializeWorker();

    // Perform OCR
    const { data } = await tesseractWorker.recognize(imageBuffer);

    return {
      text: data.text,
      confidence: data.confidence,
      words: data.words?.length || 0,
      lines: data.lines?.length || 0
    };
  } catch (error) {
    console.error('OCR extraction error:', error);
    throw error;
  }
}

/**
 * Process product image and extract compliance fields
 * @param {string} imageUrl - URL of the product image
 * @returns {Object} - Extracted fields and raw OCR data
 */
async function processProductImage(imageUrl) {
  try {
    // Extract text from image
    const ocrResult = await extractTextFromImage(imageUrl);

    // Extract structured fields from OCR text
    const extractedFields = extractFieldsFromText(ocrResult.text);

    return {
      success: true,
      extractedFields,
      ocrData: {
        rawText: ocrResult.text,
        confidence: ocrResult.confidence,
        wordsFound: ocrResult.words,
        linesFound: ocrResult.lines
      }
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
      extractedFields: {},
      ocrData: {
        rawText: '',
        confidence: 0
      }
    };
  }
}

/**
 * Process multiple images for a single product
 * @param {string[]} imageUrls - Array of image URLs
 * @returns {Object} - Combined extracted fields
 */
async function processMultipleImages(imageUrls) {
  const allExtracted = {};
  const allOcrTexts = [];
  let maxConfidence = 0;

  for (const imageUrl of imageUrls) {
    try {
      const result = await processProductImage(imageUrl);
      
      if (result.success) {
        // Merge extracted fields (later extractions override if more complete)
        Object.entries(result.extractedFields).forEach(([key, value]) => {
          if (value && (!allExtracted[key] || value.length > allExtracted[key].length)) {
            allExtracted[key] = value;
          }
        });
        
        allOcrTexts.push(result.ocrData.rawText);
        maxConfidence = Math.max(maxConfidence, result.ocrData.confidence);
      }
    } catch (error) {
      console.error(`Error processing image ${imageUrl}:`, error);
    }
  }

  return {
    extractedFields: allExtracted,
    ocrData: {
      rawText: allOcrTexts.join('\n---\n'),
      confidence: maxConfidence,
      imagesProcessed: imageUrls.length
    }
  };
}

/**
 * Cleanup worker when shutting down
 */
async function terminateWorker() {
  if (worker) {
    await worker.terminate();
    worker = null;
  }
}

// Cleanup on process exit
process.on('SIGINT', terminateWorker);
process.on('SIGTERM', terminateWorker);

module.exports = {
  extractTextFromImage,
  processProductImage,
  processMultipleImages,
  terminateWorker
};
