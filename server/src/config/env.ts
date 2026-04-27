import dotenv from 'dotenv';

dotenv.config();

const port = Number(process.env.PORT) || 4000;
const mongoUri = process.env.MONGO_URI || '';
const clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const nodeEnv = process.env.NODE_ENV || 'development';
const redisUrl = process.env.REDIS_URL || '';

if (nodeEnv === 'production' && !mongoUri) {
  console.error('FATAL: MONGO_URI is required in production.');
  process.exit(1);
}

export const env = {
  port,
  mongoUri,
  clientOrigin,
  nodeEnv,
  redisUrl,
  isProduction: nodeEnv === 'production',
};
