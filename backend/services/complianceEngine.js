/**
 * Compliance Rule Engine for Legal Metrology (Packaged Commodities) Rules, 2011
 * 
 * This engine validates product information against mandatory declarations:
 * - Manufacturer/Importer details
 * - Net quantity
 * - MRP (inclusive of taxes)
 * - Consumer care information
 * - Date of manufacture/import
 * - Country of origin
 */

// Scoring weights for each field
const FIELD_WEIGHTS = {
  mrp: 25,
  netQuantity: 20,
  manufacturer: 15,
  countryOfOrigin: 15,
  dateOfManufacture: 10,
  expiryDate: 10,       // Required for food products
  customerCare: 5,
  importerDetails: 5,
  fssaiLicense: 5       // Required for food products
};

// Validation patterns
const PATTERNS = {
  // MRP patterns: ₹1234, Rs. 1234, MRP: 1234
  mrp: /(?:₹|Rs\.?|INR|MRP[:\s]*₹?)\s*(\d{1,6}(?:[.,]\d{1,2})?)/i,
  
  // Net quantity: 100g, 1.5kg, 500ml, 1L, 10pcs
  netQuantity: /(\d+(?:\.\d+)?)\s*(g|gm|gms|gram|grams|kg|kgs|kilogram|ml|mL|l|L|litre|liter|pcs|pieces|units)/i,
  
  // Country of origin
  countryOfOrigin: /(?:country\s*of\s*origin|made\s*in|manufactured\s*in|product\s*of)[:\s]*([a-zA-Z\s]+)/i,
  
  // Date patterns: DD/MM/YYYY, MM/YYYY, Jan 2024, etc.
  date: /(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{1,2}[\/\-]\d{2,4}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[.\s]*\d{2,4})/i,
  
  // FSSAI License: 13-14 digit number
  fssaiLicense: /(?:fssai|lic|license)[:\s#]*(\d{13,14})/i,
  
  // Phone/Customer care
  customerCare: /(?:customer\s*care|toll\s*free|helpline|contact)[:\s]*([\d\-\s+()]{10,})/i,
  
  // Email pattern
  email: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/i
};

/**
 * Validate a single field
 */
function validateField(fieldName, value) {
  if (!value || value.trim() === '') {
    return {
      isValid: false,
      severity: 'critical',
      message: `${formatFieldName(fieldName)} is missing`
    };
  }

  // Field-specific validation
  switch (fieldName) {
    case 'mrp':
      if (!PATTERNS.mrp.test(value)) {
        return {
          isValid: false,
          severity: 'warning',
          message: 'MRP format is invalid. Should be in format: ₹XXX or Rs. XXX'
        };
      }
      break;

    case 'netQuantity':
      if (!PATTERNS.netQuantity.test(value)) {
        return {
          isValid: false,
          severity: 'warning',
          message: 'Net Quantity format is invalid. Should include unit (g, kg, ml, L, pcs)'
        };
      }
      break;

    case 'countryOfOrigin':
      // Just needs to be present and non-empty
      if (value.length < 2) {
        return {
          isValid: false,
          severity: 'warning',
          message: 'Country of Origin appears incomplete'
        };
      }
      break;

    case 'dateOfManufacture':
      if (!PATTERNS.date.test(value)) {
        return {
          isValid: false,
          severity: 'warning',
          message: 'Date of Manufacture format is invalid'
        };
      }
      break;

    case 'fssaiLicense':
      if (value && !PATTERNS.fssaiLicense.test(value)) {
        return {
          isValid: false,
          severity: 'info',
          message: 'FSSAI License format may be invalid (should be 13-14 digits)'
        };
      }
      break;
  }

  return { isValid: true };
}

/**
 * Format field name for display
 */
function formatFieldName(fieldName) {
  const names = {
    mrp: 'MRP (Maximum Retail Price)',
    netQuantity: 'Net Quantity',
    manufacturer: 'Manufacturer Details',
    countryOfOrigin: 'Country of Origin',
    dateOfManufacture: 'Date of Manufacture',
    customerCare: 'Customer Care Information',
    importerDetails: 'Importer Details',
    fssaiLicense: 'FSSAI License Number',
    packerDetails: 'Packer Details'
  };
  return names[fieldName] || fieldName;
}

/**
 * Check compliance for a product
 * @param {Object} product - Product data with Legal Metrology fields
 * @returns {Object} - Compliance result with score, status, and violations
 */
function checkCompliance(product) {
  const violations = [];
  let score = 100;

  // Required fields to check
  const requiredFields = [
    'mrp',
    'netQuantity',
    'manufacturer',
    'countryOfOrigin',
    'dateOfManufacture'
  ];

  // Optional but recommended fields
  const optionalFields = [
    'customerCare',
    'importerDetails'
  ];

  // Check required fields
  for (const field of requiredFields) {
    const value = product[field];
    const validation = validateField(field, value);

    if (!validation.isValid) {
      const weight = FIELD_WEIGHTS[field] || 10;
      score -= weight;
      
      violations.push({
        field: formatFieldName(field),
        description: validation.message,
        severity: validation.severity
      });
    }
  }

  // Check optional fields (lower penalty)
  for (const field of optionalFields) {
    const value = product[field];
    if (!value || value.trim() === '') {
      const weight = FIELD_WEIGHTS[field] || 5;
      score -= Math.floor(weight / 2); // Half penalty for optional fields
      
      violations.push({
        field: formatFieldName(field),
        description: `${formatFieldName(field)} is recommended but missing`,
        severity: 'info'
      });
    }
  }

  // FSSAI check for food products (detected by keywords)
  const isFoodProduct = detectFoodProduct(product.name);
  if (isFoodProduct) {
    // FSSAI License is mandatory for food products
    const fssaiValidation = validateField('fssaiLicense', product.fssaiLicense);
    if (!fssaiValidation.isValid) {
      score -= FIELD_WEIGHTS.fssaiLicense;
      violations.push({
        field: formatFieldName('fssaiLicense'),
        description: 'FSSAI License is required for food products',
        severity: 'critical'
      });
    }
    
    // Expiry Date is mandatory for food products per FSSAI regulations
    const expiryValidation = validateField('expiryDate', product.expiryDate);
    if (!expiryValidation.isValid) {
      score -= 10; // Weight for expiry date
      violations.push({
        field: 'Expiry Date',
        description: 'Expiry Date is required for food products per FSSAI',
        severity: 'critical'
      });
    }
  }

  // Ensure score doesn't go below 0
  score = Math.max(0, score);

  // Determine status based on score
  let status;
  if (score >= 80) {
    status = 'compliant';
  } else if (score >= 60) {
    status = 'warning';
  } else {
    status = 'non-compliant';
  }

  return {
    complianceScore: score,
    status,
    violations,
    checkedAt: new Date().toISOString()
  };
}

/**
 * Detect if product is a food item based on name/category
 */
function detectFoodProduct(productName) {
  if (!productName) return false;
  
  const foodKeywords = [
    // Product types
    'biscuit', 'cookie', 'chocolate', 'snack', 'chips', 'namkeen',
    'juice', 'drink', 'beverage', 'tea', 'coffee', 'water', 'soda', 'cola',
    'rice', 'wheat', 'flour', 'atta', 'dal', 'pulse', 'grain',
    'oil', 'ghee', 'butter', 'milk', 'dairy', 'cheese', 'yogurt', 'curd', 'paneer',
    'sauce', 'ketchup', 'pickle', 'jam', 'honey', 'chutney',
    'spice', 'masala', 'salt', 'sugar', 'seasoning',
    'noodles', 'pasta', 'cereal', 'oats', 'muesli',
    'candy', 'sweet', 'mithai', 'halwa', 'ladoo',
    'bread', 'cake', 'pastry', 'bakery',
    'fruit', 'vegetable', 'meat', 'chicken', 'fish', 'egg', 'protein',
    'food', 'edible', 'consumable', 'eatable',
    'soup', 'broth', 'stock', 'curry',
    'ice cream', 'kulfi', 'frozen',
    
    // Brand names (common food brands)
    'nestle', 'britannia', 'parle', 'amul', 'haldiram', 'bikaji',
    'maggi', 'kitkat', 'oreo', 'cadbury', 'dairy milk', 'bournvita',
    'mtr', 'catch', 'everest', 'mdh', 'tata', 'red label',
    'tropicana', 'real', 'frooti', 'maaza', 'slice', 'minute maid',
    'lays', 'kurkure', 'bingo', 'pringles', 'doritos',
    'good day', 'marie', 'bourbon', 'hide and seek', 'sunfeast',
    'aashirvaad', 'fortune', 'saffola', 'sundrop',
    'mother dairy', 'verka', 'nandini', 'milma'
  ];
  
  const lowerName = productName.toLowerCase();
  return foodKeywords.some(keyword => lowerName.includes(keyword));
}

/**
 * Extract compliance fields from OCR text
 */
function extractFieldsFromText(text) {
  if (!text) return {};

  const extracted = {};

  // Extract MRP
  const mrpMatch = text.match(PATTERNS.mrp);
  if (mrpMatch) {
    extracted.mrp = `₹${mrpMatch[1]}`;
  }

  // Extract Net Quantity
  const netQtyMatch = text.match(PATTERNS.netQuantity);
  if (netQtyMatch) {
    extracted.netQuantity = `${netQtyMatch[1]}${netQtyMatch[2]}`;
  }

  // Extract Country of Origin
  const countryMatch = text.match(PATTERNS.countryOfOrigin);
  if (countryMatch) {
    extracted.countryOfOrigin = countryMatch[1].trim();
  }

  // Extract Date of Manufacture
  const dateMatch = text.match(/(?:mfg|mfd|manufactured|date\s*of\s*mfg|dom)[:\s]*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{1,2}[\/\-]\d{2,4})/i);
  if (dateMatch) {
    extracted.dateOfManufacture = dateMatch[1];
  }

  // Extract Expiry Date
  const expiryMatch = text.match(/(?:exp|expiry|best\s*before|use\s*by)[:\s]*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{1,2}[\/\-]\d{2,4})/i);
  if (expiryMatch) {
    extracted.expiryDate = expiryMatch[1];
  }

  // Extract FSSAI License
  const fssaiMatch = text.match(PATTERNS.fssaiLicense);
  if (fssaiMatch) {
    extracted.fssaiLicense = fssaiMatch[1];
  }

  // Extract Customer Care / Contact
  const customerCareMatch = text.match(PATTERNS.customerCare);
  if (customerCareMatch) {
    extracted.customerCare = customerCareMatch[1].trim();
  }

  // Extract Email
  const emailMatch = text.match(PATTERNS.email);
  if (emailMatch) {
    extracted.customerCare = (extracted.customerCare || '') + ' ' + emailMatch[0];
  }

  // Try to extract manufacturer (this is harder - look for common patterns)
  const mfgMatch = text.match(/(?:manufactured\s*by|mfg\s*by|marketed\s*by|packed\s*by)[:\s]*([^\n,]+)/i);
  if (mfgMatch) {
    extracted.manufacturer = mfgMatch[1].trim();
  }

  return extracted;
}

/**
 * Get compliance statistics from a list of products
 */
function getComplianceStats(products) {
  if (!products || products.length === 0) {
    return {
      total: 0,
      compliant: 0,
      nonCompliant: 0,
      warnings: 0,
      averageScore: 0
    };
  }

  const stats = {
    total: products.length,
    compliant: 0,
    nonCompliant: 0,
    warnings: 0,
    averageScore: 0
  };

  let totalScore = 0;

  for (const product of products) {
    totalScore += product.complianceScore || 0;
    
    switch (product.status) {
      case 'compliant':
        stats.compliant++;
        break;
      case 'non-compliant':
        stats.nonCompliant++;
        break;
      case 'warning':
        stats.warnings++;
        break;
    }
  }

  stats.averageScore = Math.round(totalScore / products.length);

  return stats;
}

/**
 * Get violation frequency from products
 */
function getViolationFrequency(products) {
  const frequency = {};

  for (const product of products) {
    if (product.violations && product.violations.length > 0) {
      for (const violation of product.violations) {
        const field = violation.field;
        frequency[field] = (frequency[field] || 0) + 1;
      }
    }
  }

  // Convert to sorted array
  return Object.entries(frequency)
    .map(([field, count]) => ({ field, count }))
    .sort((a, b) => b.count - a.count);
}

module.exports = {
  checkCompliance,
  validateField,
  extractFieldsFromText,
  getComplianceStats,
  getViolationFrequency,
  detectFoodProduct,
  PATTERNS,
  FIELD_WEIGHTS
};
