import mongoose from 'mongoose';
import { env } from './env.js';

export const connectDb = async (): Promise<void> => {
  if (!env.mongoUri) {
    console.warn('No MONGO_URI provided. MongoDB connection skipped.');
    return;
  }

  // Fail fast when Mongo is unreachable so API calls don't hang on buffered operations.
  mongoose.set('bufferCommands', false);
  mongoose.set('bufferTimeoutMS', 0);

  try {
    await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
      socketTimeoutMS: 20000,
    });
    console.log('MongoDB connected');
  } catch (error) {
    console.error('MongoDB connection failed:', error);
    if (env.isProduction) {
      process.exit(1);
    }
    throw error;
  }
};
