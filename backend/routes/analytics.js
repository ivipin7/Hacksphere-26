const express = require('express');
const router = express.Router();
const Product = require('../models/Product');
const { optionalAuth } = require('../middleware/auth');
const { getComplianceStats, getViolationFrequency } = require('../services/complianceEngine');

// @desc    Get dashboard summary statistics
// @route   GET /api/analytics/summary
// @access  Public
router.get('/summary', optionalAuth, async (req, res) => {
  try {
    const [
      totalProducts,
      compliantCount,
      nonCompliantCount,
      warningCount,
      avgScoreResult
    ] = await Promise.all([
      Product.countDocuments(),
      Product.countDocuments({ status: 'compliant' }),
      Product.countDocuments({ status: 'non-compliant' }),
      Product.countDocuments({ status: 'warning' }),
      Product.aggregate([
        { $group: { _id: null, avgScore: { $avg: '$complianceScore' } } }
      ])
    ]);

    const avgScore = avgScoreResult.length > 0 
      ? Math.round(avgScoreResult[0].avgScore) 
      : 0;

    res.json({
      success: true,
      data: {
        totalProducts,
        compliantCount,
        nonCompliantCount,
        warningCount,
        averageScore: avgScore,
        complianceRate: totalProducts > 0 
          ? Math.round((compliantCount / totalProducts) * 100) 
          : 0
      }
    });
  } catch (error) {
    console.error('Get summary error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @desc    Get compliance distribution for pie chart
// @route   GET /api/analytics/distribution
// @access  Public
router.get('/distribution', optionalAuth, async (req, res) => {
  try {
    const distribution = await Product.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    const colors = {
      'compliant': '#22c55e',      // green
      'non-compliant': '#ef4444', // red
      'warning': '#f59e0b',       // amber
      'pending': '#6b7280'        // gray
    };

    const data = distribution.map(item => ({
      name: item._id ? item._id.charAt(0).toUpperCase() + item._id.slice(1).replace('-', ' ') : 'Unknown',
      value: item.count,
      color: colors[item._id] || '#6b7280'
    }));

    res.json({
      success: true,
      data
    });
  } catch (error) {
    console.error('Get distribution error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @desc    Get top violated fields for bar chart
// @route   GET /api/analytics/violations/top
// @access  Public
router.get('/violations/top', optionalAuth, async (req, res) => {
  try {
    const { limit = 10 } = req.query;

    // Aggregate violations from all products
    const violationStats = await Product.aggregate([
      { $unwind: '$violations' },
      {
        $group: {
          _id: '$violations.field',
          count: { $sum: 1 }
        }
      },
      { $sort: { count: -1 } },
      { $limit: parseInt(limit) },
      {
        $project: {
          _id: 0,
          field: '$_id',
          count: 1
        }
      }
    ]);

    res.json({
      success: true,
      data: violationStats
    });
  } catch (error) {
    console.error('Get top violations error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @desc    Get platform-wise compliance
// @route   GET /api/analytics/platforms
// @access  Public
router.get('/platforms', optionalAuth, async (req, res) => {
  try {
    const platformStats = await Product.aggregate([
      {
        $group: {
          _id: '$platform',
          total: { $sum: 1 },
          avgScore: { $avg: '$complianceScore' },
          compliant: {
            $sum: { $cond: [{ $eq: ['$status', 'compliant'] }, 1, 0] }
          },
          nonCompliant: {
            $sum: { $cond: [{ $eq: ['$status', 'non-compliant'] }, 1, 0] }
          },
          warnings: {
            $sum: { $cond: [{ $eq: ['$status', 'warning'] }, 1, 0] }
          }
        }
      },
      {
        $project: {
          _id: 0,
          platform: '$_id',
          total: 1,
          avgScore: { $round: ['$avgScore', 0] },
          compliant: 1,
          nonCompliant: 1,
          warnings: 1,
          complianceRate: {
            $round: [{ $multiply: [{ $divide: ['$compliant', '$total'] }, 100] }, 0]
          }
        }
      },
      { $sort: { total: -1 } }
    ]);

    res.json({
      success: true,
      data: platformStats
    });
  } catch (error) {
    console.error('Get platform stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @desc    Get recent violations
// @route   GET /api/analytics/violations/recent
// @access  Public
router.get('/violations/recent', optionalAuth, async (req, res) => {
  try {
    const { limit = 10 } = req.query;

    const recentViolations = await Product.find({
      status: { $in: ['non-compliant', 'warning'] }
    })
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .select('name platform complianceScore status violations createdAt')
      .lean();

    res.json({
      success: true,
      data: recentViolations
    });
  } catch (error) {
    console.error('Get recent violations error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// @desc    Get compliance trends (last 30 days)
// @route   GET /api/analytics/trends
// @access  Public
router.get('/trends', optionalAuth, async (req, res) => {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const trends = await Product.aggregate([
      {
        $match: {
          createdAt: { $gte: thirtyDaysAgo }
        }
      },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m-%d', date: '$createdAt' }
          },
          scanned: { $sum: 1 },
          avgScore: { $avg: '$complianceScore' },
          compliant: {
            $sum: { $cond: [{ $eq: ['$status', 'compliant'] }, 1, 0] }
          },
          nonCompliant: {
            $sum: { $cond: [{ $eq: ['$status', 'non-compliant'] }, 1, 0] }
          }
        }
      },
      { $sort: { _id: 1 } },
      {
        $project: {
          _id: 0,
          date: '$_id',
          scanned: 1,
          avgScore: { $round: ['$avgScore', 0] },
          compliant: 1,
          nonCompliant: 1
        }
      }
    ]);

    res.json({
      success: true,
      data: trends
    });
  } catch (error) {
    console.error('Get trends error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

module.exports = router;
