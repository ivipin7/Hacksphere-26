/**
 * Import Products from JSON/CSV
 * 
 * Usage:
 *   node scripts/importProducts.js data/products.json
 *   node scripts/importProducts.js data/products.csv
 * 
 * JSON Format:
 * [
 *   {
 *     "name": "Product Name",
 *     "platform": "Amazon",  // Amazon, Flipkart, Zepto, BigBasket, Blinkit, Swiggy, Nykaa
 *     "platformUrl": "https://...",
 *     "image": "https://...",
 *     "price": "₹45",
 *     "mrp": "₹50",
 *     "netQuantity": "200g",
 *     "manufacturer": "Company Name",
 *     "countryOfOrigin": "India",
 *     "dateOfManufacture": "Jan 2026",
 *     "expiryDate": "Jul 2026",
 *     "fssaiLicense": "10013022001234",
 *     "packerDetails": "...",
 *     "customerCare": "1800-xxx-xxxx",
 *     "importerDetails": ""
 *   }
 * ]
 * 
 * CSV Format:
 * name,platform,platformUrl,price,mrp,netQuantity,manufacturer,countryOfOrigin,fssaiLicense
 * "Product Name","Amazon","https://...","₹45","₹50","200g","Company","India","10013022001234"
 */

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const crypto = require('crypto');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const Product = require('../models/Product');
const { checkCompliance } = require('../services/complianceEngine');

// Generate unique product ID
function generateProductId(platform, name, url = '') {
  const source = url || `${platform}-${name}`;
  return crypto.createHash('md5').update(source.toLowerCase()).digest('hex').substring(0, 16);
}

// Parse CSV line (handles quoted fields)
function parseCSVLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

// Parse CSV to JSON
function parseCSV(content) {
  const lines = content.split('\n').filter(l => l.trim());
  if (lines.length < 2) return [];
  
  const headers = parseCSVLine(lines[0]);
  const products = [];
  
  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    const product = {};
    headers.forEach((header, idx) => {
      product[header.trim()] = values[idx] || '';
    });
    products.push(product);
  }
  
  return products;
}

// Validate product data
function validateProduct(product) {
  const validPlatforms = ['Amazon', 'Flipkart', 'Zepto', 'BigBasket', 'Blinkit', 'Meesho', 'Swiggy', 'Nykaa', 'Other'];
  
  if (!product.name || product.name.length < 3) {
    return { valid: false, error: 'Name is required (min 3 chars)' };
  }
  
  if (!product.platform || !validPlatforms.includes(product.platform)) {
    return { valid: false, error: `Platform must be one of: ${validPlatforms.join(', ')}` };
  }
  
  return { valid: true };
}

async function importProducts(filePath) {
  console.log('═'.repeat(60));
  console.log('📥 PRODUCT IMPORT TOOL');
  console.log('═'.repeat(60));
  
  // Check file exists
  if (!fs.existsSync(filePath)) {
    console.error(`❌ File not found: ${filePath}`);
    process.exit(1);
  }
  
  const ext = path.extname(filePath).toLowerCase();
  const content = fs.readFileSync(filePath, 'utf-8');
  
  let products = [];
  
  if (ext === '.json') {
    try {
      products = JSON.parse(content);
      if (!Array.isArray(products)) {
        products = [products]; // Single object
      }
    } catch (e) {
      console.error('❌ Invalid JSON file:', e.message);
      process.exit(1);
    }
  } else if (ext === '.csv') {
    products = parseCSV(content);
  } else {
    console.error('❌ Unsupported file format. Use .json or .csv');
    process.exit(1);
  }
  
  console.log(`📄 File: ${filePath}`);
  console.log(`📦 Products to import: ${products.length}`);
  console.log('─'.repeat(60));
  
  // Connect to MongoDB
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✓ MongoDB connected\n');
  } catch (err) {
    console.error('❌ MongoDB connection failed:', err.message);
    process.exit(1);
  }
  
  let imported = 0;
  let skipped = 0;
  let errors = 0;
  let compliant = 0;
  let warning = 0;
  let nonCompliant = 0;
  
  for (let i = 0; i < products.length; i++) {
    const product = products[i];
    
    // Validate
    const validation = validateProduct(product);
    if (!validation.valid) {
      console.log(`   [${i + 1}] ❌ Invalid: ${validation.error}`);
      errors++;
      continue;
    }
    
    // Generate productId
    const productId = generateProductId(product.platform, product.name, product.platformUrl);
    
    // Check if exists
    const existing = await Product.findOne({ productId });
    if (existing) {
      console.log(`   [${i + 1}] ⏭ Skip duplicate: ${product.name.substring(0, 40)}...`);
      skipped++;
      continue;
    }
    
    // Run compliance check
    const complianceResult = checkCompliance(product);
    
    // Save to database
    try {
      await Product.create({
        productId,
        name: product.name,
        platform: product.platform,
        platformUrl: product.platformUrl || '',
        image: product.image || '',
        price: product.price || '',
        mrp: product.mrp || '',
        netQuantity: product.netQuantity || '',
        manufacturer: product.manufacturer || '',
        countryOfOrigin: product.countryOfOrigin || '',
        dateOfManufacture: product.dateOfManufacture || '',
        expiryDate: product.expiryDate || '',
        fssaiLicense: product.fssaiLicense || '',
        packerDetails: product.packerDetails || '',
        customerCare: product.customerCare || '',
        importerDetails: product.importerDetails || '',
        ...complianceResult,
        scannedAt: new Date(),
      });
      
      imported++;
      
      if (complianceResult.status === 'compliant') compliant++;
      else if (complianceResult.status === 'warning') warning++;
      else nonCompliant++;
      
      const icon = complianceResult.status === 'compliant' ? '✅' : 
                   complianceResult.status === 'warning' ? '⚠️' : '❌';
      console.log(`   [${i + 1}] ${icon} ${product.name.substring(0, 45)}... (Score: ${complianceResult.complianceScore}%)`);
      
    } catch (err) {
      console.log(`   [${i + 1}] ❌ Error: ${err.message.substring(0, 50)}`);
      errors++;
    }
  }
  
  console.log('\n' + '═'.repeat(60));
  console.log('📊 IMPORT SUMMARY');
  console.log('═'.repeat(60));
  console.log(`   ✅ Imported: ${imported}`);
  console.log(`   ⏭ Skipped (duplicates): ${skipped}`);
  console.log(`   ❌ Errors: ${errors}`);
  console.log('─'.repeat(60));
  console.log(`   Compliant: ${compliant} | Warning: ${warning} | Non-Compliant: ${nonCompliant}`);
  console.log('═'.repeat(60));
  
  await mongoose.disconnect();
  process.exit(0);
}

// Export function to generate sample template
function generateTemplate() {
  const sampleProducts = [
    {
      name: "Britannia Good Day Cashew Cookies 200g",
      platform: "Amazon",
      platformUrl: "https://www.amazon.in/dp/B00QOXEKXA",
      image: "https://m.media-amazon.com/images/I/71zTGI0xIML.jpg",
      price: "₹40",
      mrp: "₹45",
      netQuantity: "200g",
      manufacturer: "Britannia Industries Ltd",
      countryOfOrigin: "India",
      dateOfManufacture: "Feb 2026",
      expiryDate: "Aug 2026",
      fssaiLicense: "10013022001234",
      packerDetails: "Britannia Industries, Mumbai",
      customerCare: "1800-425-5858",
      importerDetails: ""
    },
    {
      name: "Amul Butter 500g",
      platform: "BigBasket",
      platformUrl: "",
      image: "",
      price: "₹270",
      mrp: "₹275",
      netQuantity: "500g",
      manufacturer: "Gujarat Cooperative Milk Marketing Federation",
      countryOfOrigin: "India",
      dateOfManufacture: "",
      expiryDate: "",
      fssaiLicense: "10012021000001",
      packerDetails: "",
      customerCare: "",
      importerDetails: ""
    }
  ];
  
  return JSON.stringify(sampleProducts, null, 2);
}

// Main
if (require.main === module) {
  const args = process.argv.slice(2);
  
  if (args.includes('--template')) {
    // Generate sample template
    const template = generateTemplate();
    const templatePath = path.join(__dirname, '..', 'data', 'sample_products.json');
    
    // Create data folder if not exists
    const dataDir = path.join(__dirname, '..', 'data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    
    fs.writeFileSync(templatePath, template);
    console.log(`✅ Sample template created: ${templatePath}`);
    console.log('\nEdit this file and run:');
    console.log(`   node scripts/importProducts.js data/sample_products.json`);
    process.exit(0);
  }
  
  if (args.length === 0) {
    console.log('Usage:');
    console.log('   node scripts/importProducts.js <file.json|file.csv>');
    console.log('   node scripts/importProducts.js --template  (create sample)');
    console.log('\nExample:');
    console.log('   node scripts/importProducts.js data/teammate_products.json');
    process.exit(1);
  }
  
  importProducts(args[0]);
}

module.exports = { importProducts, generateTemplate, parseCSV };
