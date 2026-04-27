import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { createClient } from 'redis';
import { env } from './env.js';

export const setupRedisAdapter = async (io: Server) => {
  if (!env.redisUrl) {
    console.log('Redis adapter disabled (no REDIS_URL configured)');
    return;
  }

  try {
    const pubClient = createClient({ url: env.redisUrl });
    const subClient = pubClient.duplicate();

    await Promise.all([pubClient.connect(), subClient.connect()]);

    io.adapter(createAdapter(pubClient, subClient));
    console.log('Redis adapter enabled for Socket.io');
  } catch (err) {
    console.error('Redis adapter setup failed:', err);
  }
};
