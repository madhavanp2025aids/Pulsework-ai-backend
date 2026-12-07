import mongoose from 'mongoose';
import logger from '../utils/logger.js';

/**
 * Connect to MongoDB using Mongoose.
 */
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI);
    logger.info('MongoDB connected', {
      action: 'DB_CONNECT',
      host: conn.connection.host,
    });
  } catch (error) {
    logger.error('MongoDB connection failed', {
      action: 'DB_CONNECT_ERROR',
      error: error.message,
    });
    process.exit(1);
  }
};

export default connectDB;
