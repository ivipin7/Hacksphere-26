/**
 * Create TTL (Time-to-Live) index for automatic product expiration
 * 
 * Run once: node scripts/createTTLIndex.js
 * 
 * This creates a MongoDB index that auto-deletes products when expiresAt passes.
 * Products are automatically refreshed when searched (live scraping updates the TTL).
 */

require('dotenv').config();
const mongoose = require('mongoose');

async function createTTLIndex() {
  console.log('═'.repeat(50));
  console.log('🗄️  CREATING TTL INDEX FOR STALE DATA MANAGEMENT');
  console.log('═'.repeat(50));

  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✓ Connected to MongoDB');
    
    const Product = require('../models/Product');
    
    // Check existing indexes
    const existingIndexes = await Product.collection.indexes();
    console.log(`\n📋 Existing indexes: ${existingIndexes.length}`);
    
    const hasTTLIndex = existingIndexes.some(idx => 
      idx.key && idx.key.expiresAt && idx.expireAfterSeconds !== undefined
    );
    
    if (hasTTLIndex) {
      console.log('⚠️  TTL index already exists on expiresAt field');
    } else {
      // Create TTL index on expiresAt field
      // expireAfterSeconds: 0 means delete when expiresAt time passes
      await Product.collection.createIndex(
        { expiresAt: 1 },
        { expireAfterSeconds: 0, background: true }
      );
      console.log('✅ TTL index created on expiresAt field');
    }
    
    // Also create index on scannedAt for freshness queries
    const hasScannedAtIndex = existingIndexes.some(idx => 
      idx.key && idx.key.scannedAt
    );
    
    if (!hasScannedAtIndex) {
      await Product.collection.createIndex(
        { scannedAt: -1 },
        { background: true }
      );
      console.log('✅ Index created on scannedAt field');
    }
    
    console.log('\n' + '─'.repeat(50));
    console.log('📊 TTL CONFIGURATION:');
    console.log('─'.repeat(50));
    console.log('   • Products auto-expire: 7 days after last update');
    console.log('   • Live scraping resets TTL (keeps data fresh)');
    console.log('   • MongoDB checks every 60 seconds for expired docs');
    console.log('');
    console.log('💡 To change TTL duration, modify FRESHNESS_THRESHOLD_DAYS');
    console.log('   in backend/routes/scraper.js');
    console.log('═'.repeat(50));
    
    await mongoose.disconnect();
    console.log('\n✓ Done!');
    process.exit(0);
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

createTTLIndex();
