const mongoose = require('mongoose');
const crypto = require('crypto');

// Generate unique product ID from platform + name or URL
function generateProductId(platform, name, url = '') {
  const source = url || `${platform}-${name}`;
  return crypto.createHash('md5').update(source.toLowerCase()).digest('hex').substring(0, 16);
}

const violationSchema = new mongoose.Schema({
  field: {
    type: String,
    required: true
  },
  description: {
    type: String,
    required: true
  },
  severity: {
    type: String,
    enum: ['critical', 'warning', 'info'],
    default: 'warning'
  }
}, { _id: false });

const productSchema = new mongoose.Schema({
  productId: {
    type: String,
    unique: true,
    index: true,
    sparse: true
  },
  name: {
    type: String,
    required: [true, 'Product name is required'],
    trim: true,
    maxlength: [500, 'Name cannot be more than 500 characters']
  },
  image: {
    type: String,
    default: ''
  },
  platform: {
    type: String,
    enum: ['Amazon', 'Flipkart', 'Zepto', 'BigBasket', 'Blinkit', 'Meesho', 'Swiggy', 'Nykaa', 'Other'],
    required: true
  },
  platformUrl: {
    type: String,
    default: ''
  },
  price: {
    type: String,
    default: ''
  },
  complianceScore: {
    type: Number,
    min: 0,
    max: 100,
    default: 0
  },
  status: {
    type: String,
    enum: ['compliant', 'non-compliant', 'warning', 'pending'],
    default: 'pending'
  },
  // Legal Metrology fields
  mrp: {
    type: String,
    default: ''
  },
  netQuantity: {
    type: String,
    default: ''
  },
  manufacturer: {
    type: String,
    default: ''
  },
  countryOfOrigin: {
    type: String,
    default: ''
  },
  dateOfManufacture: {
    type: String,
    default: ''
  },
  expiryDate: {
    type: String,
    default: ''
  },
  fssaiLicense: {
    type: String,
    default: ''
  },
  importerDetails: {
    type: String,
    default: ''
  },
  packerDetails: {
    type: String,
    default: ''
  },
  customerCare: {
    type: String,
    default: ''
  },
  // Violations array
  violations: [violationSchema],
  // Reference to scan job
  scanId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Scan'
  },
  // AI extraction metadata
  extractedFields: {
    raw: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    confidence: {
      type: Number,
      default: 0
    },
    ocrText: {
      type: String,
      default: ''
    }
  },
  // Timestamps
  scannedAt: {
    type: Date,
    default: Date.now,
    index: true
  },
  lastUpdated: {
    type: Date,
    default: Date.now
  },
  // TTL (Time-to-Live) - for tracking stale data
  expiresAt: {
    type: Date,
    index: true,
    default: function() {
      return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days from now
    }
  },
  // Track scraping method
  scrapedMethod: {
    type: String,
    enum: ['live', 'batch', 'imported'],
    default: 'batch'
  },
  // Freshness flag
  isStale: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

// Index for text search
productSchema.index({ 
  name: 'text', 
  manufacturer: 'text', 
  platform: 'text' 
});

// Index for filtering
productSchema.index({ status: 1, platform: 1, complianceScore: 1 });

// Pre-save hook to generate productId and manage freshness
productSchema.pre('save', function(next) {
  if (!this.productId) {
    this.productId = generateProductId(this.platform, this.name, this.platformUrl);
  }
  
  // Update lastUpdated on every save
  this.lastUpdated = new Date();
  
  // Reset expiresAt on update (7 days from now)
  if (!this.isNew) {
    this.expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    this.isStale = false;
  }
  
  next();
});

// Static method: Check if product data is stale (older than threshold days)
productSchema.statics.isProductStale = function(scannedAt, thresholdDays = 7) {
  const now = new Date();
  const staleDate = new Date(scannedAt.getTime() + thresholdDays * 24 * 60 * 60 * 1000);
  return now > staleDate;
};

// Static method: Get fresh products only (not stale)
productSchema.statics.findFresh = function(query = {}, thresholdDays = 7) {
  const freshDate = new Date(Date.now() - thresholdDays * 24 * 60 * 60 * 1000);
  return this.find({
    ...query,
    scannedAt: { $gt: freshDate }
  });
};

const Product = mongoose.model('Product', productSchema);
Product.generateProductId = generateProductId;

module.exports = Product;
