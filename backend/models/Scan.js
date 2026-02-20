const mongoose = require('mongoose');

const scanSchema = new mongoose.Schema({
  keyword: {
    type: String,
    required: [true, 'Search keyword is required'],
    trim: true
  },
  status: {
    type: String,
    enum: ['pending', 'running', 'completed', 'failed'],
    default: 'pending'
  },
  platforms: [{
    type: String,
    enum: ['Amazon', 'Flipkart', 'Zepto', 'BigBasket', 'Blinkit', 'Meesho', 'Swiggy', 'Nykaa', 'Other']
  }],
  productsFound: {
    type: Number,
    default: 0
  },
  productsProcessed: {
    type: Number,
    default: 0
  },
  compliantCount: {
    type: Number,
    default: 0
  },
  nonCompliantCount: {
    type: Number,
    default: 0
  },
  warningCount: {
    type: Number,
    default: 0
  },
  averageScore: {
    type: Number,
    default: 0
  },
  errorMessage: {
    type: String,
    default: ''
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  startedAt: {
    type: Date
  },
  completedAt: {
    type: Date
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Scan', scanSchema);
