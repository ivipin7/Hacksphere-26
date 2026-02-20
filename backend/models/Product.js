const mongoose = require('mongoose');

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
    enum: ['Amazon', 'Flipkart', 'Zepto', 'BigBasket', 'Blinkit', 'Meesho', 'Swiggy', 'Other'],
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
    default: Date.now
  },
  lastUpdated: {
    type: Date,
    default: Date.now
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

module.exports = mongoose.model('Product', productSchema);
