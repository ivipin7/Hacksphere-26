const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const uri = process.env.MONGO_URI;
    
    if (!uri) {
      throw new Error('MONGO_URI is not defined in .env file');
    }

    const conn = await mongoose.connect(uri);
    console.log('MongoDB Connected: ' + conn.connection.host);
    
    return conn;
  } catch (error) {
    console.error('MongoDB Error: ' + error.message);
    process.exit(1);
  }
};

module.exports = connectDB;
