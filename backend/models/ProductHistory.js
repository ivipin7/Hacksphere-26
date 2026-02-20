const mongoose = require('mongoose');

// Schema to track historical changes to products
const productHistorySchema = new mongoose.Schema({
  // Reference to the product
  productId: {
    type: String,
    required: true,
    index: true
  },
  // Product name (for easier querying)
  productName: {
    type: String,
    required: true
  },
  platform: {
    type: String,
    required: true
  },
  // What type of change occurred
  changeType: {
    type: String,
    enum: ['created', 'updated', 'price_change', 'compliance_change', 'field_update'],
    required: true
  },
  // What fields changed
  changedFields: [{
    field: String,
    oldValue: mongoose.Schema.Types.Mixed,
    newValue: mongoose.Schema.Types.Mixed
  }],
  // Snapshot of old compliance score
  oldComplianceScore: {
    type: Number,
    default: null
  },
  // Snapshot of new compliance score
  newComplianceScore: {
    type: Number,
    default: null
  },
  // Old price
  oldPrice: {
    type: String,
    default: ''
  },
  // New price
  newPrice: {
    type: String,
    default: ''
  },
  // Old status
  oldStatus: {
    type: String,
    default: ''
  },
  // New status
  newStatus: {
    type: String,
    default: ''
  },
  // Summary of change
  summary: {
    type: String,
    default: ''
  },
  // When the change was detected
  detectedAt: {
    type: Date,
    default: Date.now,
    index: true
  },
  // Reference to the scan that detected this change
  scanId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Scan'
  }
}, {
  timestamps: true
});

// Index for efficient queries
productHistorySchema.index({ productId: 1, detectedAt: -1 });
productHistorySchema.index({ platform: 1, detectedAt: -1 });
productHistorySchema.index({ changeType: 1, detectedAt: -1 });

// Static method to record a product change
productHistorySchema.statics.recordChange = async function(oldProduct, newProduct, changeType = 'updated') {
  const changedFields = [];
  let summary = '';
  
  // Fields to track
  const fieldsToTrack = [
    'name', 'price', 'mrp', 'complianceScore', 'status',
    'netQuantity', 'manufacturer', 'countryOfOrigin',
    'dateOfManufacture', 'expiryDate', 'fssaiLicense'
  ];
  
  // If it's a new product
  if (!oldProduct) {
    return this.create({
      productId: newProduct.productId,
      productName: newProduct.name,
      platform: newProduct.platform,
      changeType: 'created',
      newComplianceScore: newProduct.complianceScore,
      newPrice: newProduct.price,
      newStatus: newProduct.status,
      summary: `New product added: ${newProduct.name}`,
      scanId: newProduct.scanId
    });
  }
  
  // Compare fields
  for (const field of fieldsToTrack) {
    const oldVal = oldProduct[field];
    const newVal = newProduct[field];
    
    if (oldVal !== newVal && (oldVal || newVal)) {
      changedFields.push({
        field,
        oldValue: oldVal,
        newValue: newVal
      });
    }
  }
  
  // No changes detected
  if (changedFields.length === 0) {
    return null;
  }
  
  // Determine change type and summary
  const priceChanged = changedFields.some(f => f.field === 'price' || f.field === 'mrp');
  const complianceChanged = changedFields.some(f => f.field === 'complianceScore' || f.field === 'status');
  
  if (priceChanged && complianceChanged) {
    changeType = 'updated';
    summary = `Price and compliance updated for ${newProduct.name}`;
  } else if (priceChanged) {
    changeType = 'price_change';
    const priceField = changedFields.find(f => f.field === 'price');
    summary = `Price changed from ${priceField?.oldValue || 'N/A'} to ${priceField?.newValue || 'N/A'}`;
  } else if (complianceChanged) {
    changeType = 'compliance_change';
    const scoreField = changedFields.find(f => f.field === 'complianceScore');
    summary = `Compliance score changed from ${scoreField?.oldValue || 'N/A'} to ${scoreField?.newValue || 'N/A'}`;
  } else {
    changeType = 'field_update';
    summary = `${changedFields.length} field(s) updated: ${changedFields.map(f => f.field).join(', ')}`;
  }
  
  return this.create({
    productId: newProduct.productId || oldProduct.productId,
    productName: newProduct.name,
    platform: newProduct.platform,
    changeType,
    changedFields,
    oldComplianceScore: oldProduct.complianceScore,
    newComplianceScore: newProduct.complianceScore,
    oldPrice: oldProduct.price,
    newPrice: newProduct.price,
    oldStatus: oldProduct.status,
    newStatus: newProduct.status,
    summary,
    scanId: newProduct.scanId
  });
};

// Static method to get history for a product
productHistorySchema.statics.getProductHistory = async function(productId, limit = 50) {
  return this.find({ productId })
    .sort({ detectedAt: -1 })
    .limit(limit);
};

// Static method to get recent changes across all products
productHistorySchema.statics.getRecentChanges = async function(options = {}) {
  const { limit = 50, platform, changeType, days = 30 } = options;
  
  const query = {
    detectedAt: { $gte: new Date(Date.now() - days * 24 * 60 * 60 * 1000) }
  };
  
  if (platform) query.platform = platform;
  if (changeType) query.changeType = changeType;
  
  return this.find(query)
    .sort({ detectedAt: -1 })
    .limit(limit);
};

// Static method to get change statistics
productHistorySchema.statics.getChangeStats = async function(days = 7) {
  const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  
  const stats = await this.aggregate([
    { $match: { detectedAt: { $gte: startDate } } },
    {
      $group: {
        _id: '$changeType',
        count: { $sum: 1 }
      }
    }
  ]);
  
  const dailyChanges = await this.aggregate([
    { $match: { detectedAt: { $gte: startDate } } },
    {
      $group: {
        _id: {
          $dateToString: { format: '%Y-%m-%d', date: '$detectedAt' }
        },
        count: { $sum: 1 }
      }
    },
    { $sort: { _id: 1 } }
  ]);
  
  return {
    byType: stats.reduce((acc, s) => ({ ...acc, [s._id]: s.count }), {}),
    daily: dailyChanges,
    total: stats.reduce((sum, s) => sum + s.count, 0)
  };
};

module.exports = mongoose.model('ProductHistory', productHistorySchema);
