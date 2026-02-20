const express = require('express');
const router = express.Router();
const ProductHistory = require('../models/ProductHistory');
const Product = require('../models/Product');
const { protect, optionalAuth } = require('../middleware/auth');

// @desc    Get recent changes across all products
// @route   GET /api/history
// @access  Public
router.get('/', optionalAuth, async (req, res) => {
  try {
    const { limit = 50, platform, changeType, days = 30 } = req.query;
    
    const changes = await ProductHistory.getRecentChanges({
      limit: parseInt(limit),
      platform,
      changeType,
      days: parseInt(days)
    });
    
    res.status(200).json({
      success: true,
      count: changes.length,
      data: changes
    });
  } catch (error) {
    console.error('Get history error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching history',
      error: error.message
    });
  }
});

// @desc    Get change statistics
// @route   GET /api/history/stats
// @access  Public
router.get('/stats', optionalAuth, async (req, res) => {
  try {
    const { days = 7 } = req.query;
    
    const stats = await ProductHistory.getChangeStats(parseInt(days));
    
    res.status(200).json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('Get history stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching history stats',
      error: error.message
    });
  }
});

// @desc    Get history for a specific product
// @route   GET /api/history/product/:productId
// @access  Public
router.get('/product/:productId', optionalAuth, async (req, res) => {
  try {
    const { productId } = req.params;
    const { limit = 50 } = req.query;
    
    const history = await ProductHistory.getProductHistory(productId, parseInt(limit));
    
    // Also get current product info
    const product = await Product.findOne({ productId }).select('name platform complianceScore status');
    
    res.status(200).json({
      success: true,
      product,
      count: history.length,
      data: history
    });
  } catch (error) {
    console.error('Get product history error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching product history',
      error: error.message
    });
  }
});

// @desc    Get history grouped by date (for timeline view)
// @route   GET /api/history/timeline
// @access  Public
router.get('/timeline', optionalAuth, async (req, res) => {
  try {
    const { days = 7 } = req.query;
    const startDate = new Date(Date.now() - parseInt(days) * 24 * 60 * 60 * 1000);
    
    const timeline = await ProductHistory.aggregate([
      { $match: { detectedAt: { $gte: startDate } } },
      {
        $group: {
          _id: {
            date: { $dateToString: { format: '%Y-%m-%d', date: '$detectedAt' } },
            changeType: '$changeType'
          },
          count: { $sum: 1 },
          changes: { $push: { productName: '$productName', summary: '$summary', platform: '$platform' } }
        }
      },
      { $sort: { '_id.date': -1 } },
      {
        $group: {
          _id: '$_id.date',
          types: {
            $push: {
              type: '$_id.changeType',
              count: '$count',
              samples: { $slice: ['$changes', 3] }
            }
          },
          totalChanges: { $sum: '$count' }
        }
      },
      { $sort: { _id: -1 } }
    ]);
    
    res.status(200).json({
      success: true,
      data: timeline
    });
  } catch (error) {
    console.error('Get timeline error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching timeline',
      error: error.message
    });
  }
});

// @desc    Export history as CSV
// @route   GET /api/history/export
// @access  Public
router.get('/export', optionalAuth, async (req, res) => {
  try {
    const { days = 30, format = 'csv' } = req.query;
    
    const changes = await ProductHistory.getRecentChanges({
      limit: 1000,
      days: parseInt(days)
    });
    
    if (format === 'csv') {
      // Generate CSV
      const headers = ['Date', 'Product', 'Platform', 'Change Type', 'Old Score', 'New Score', 'Old Price', 'New Price', 'Summary'];
      const rows = changes.map(c => [
        new Date(c.detectedAt).toISOString(),
        `"${c.productName?.replace(/"/g, '""') || ''}"`,
        c.platform,
        c.changeType,
        c.oldComplianceScore || '',
        c.newComplianceScore || '',
        `"${c.oldPrice?.replace(/"/g, '""') || ''}"`,
        `"${c.newPrice?.replace(/"/g, '""') || ''}"`,
        `"${c.summary?.replace(/"/g, '""') || ''}"`
      ]);
      
      const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename=product-history-${new Date().toISOString().split('T')[0]}.csv`);
      return res.send(csv);
    }
    
    // JSON format
    res.status(200).json({
      success: true,
      count: changes.length,
      data: changes
    });
  } catch (error) {
    console.error('Export history error:', error);
    res.status(500).json({
      success: false,
      message: 'Error exporting history',
      error: error.message
    });
  }
});

module.exports = router;
