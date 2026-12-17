import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDB(uriOverride?: string): Promise<void> {
  const uri = uriOverride ?? env.mongodbUri;
  if (!uri || uri.includes('<username>')) {
    throw new Error(
      'MONGODB_URI is not configured. Please set a valid MongoDB Atlas connection string in backend/.env'
    );
  }

  mongoose.set('strictQuery', true);

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
    maxPoolSize: 10,
  });
}

export async function disconnectDB(): Promise<void> {
  await mongoose.disconnect();
}
