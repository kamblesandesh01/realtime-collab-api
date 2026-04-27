import express from 'express';
import http from 'http';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { Server } from 'socket.io';
import roomsRouter from './routes/rooms.js';
import authRouter from './routes/auth.js';
import { connectDb } from './config/db.js';
import { env } from './config/env.js';
import { setupRedisAdapter } from './config/redis.js';
import { seedDatabase } from './seeds/seedData.js';
import {
  addUserToRoom,
  createFile,
  deleteFile,
  ensureRoom,
  getFiles,
  getPresence,
  removeUserFromRoom,
  updateFileContent,
  renameFile,
  setActiveFileForUser,
  getActiveFiles,
  lockFile,
  unlockFile,
  saveVersionNow,
  restoreVersion,
} from './services/roomStore.js';

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: env.clientOrigin,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

app.use(cors({ origin: env.clientOrigin, credentials: true }));
app.use(express.json());
app.use(cookieParser());

app.get('/api/health', (_req, res) => res.json({ status: 'ok', time: Date.now() }));
app.use('/api/auth', authRouter);
app.use('/api/rooms', roomsRouter);

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ error: 'Not found', path: _req.path });
});

// Global error handler
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// Setup Redis adapter for horizontal scaling (optional)
await setupRedisAdapter(io);

// Maintain mapping from socketId -> { roomId, userId }
const socketIndex = new Map<string, { roomId: string; userId: string }>();
// For WebRTC: roomId -> (userId -> socketId) so we can route signaling by userId
const roomUserToSocket = new Map<string, Map<string, string>>();

function getSocketIdForUser(roomId: string, userId: string): string | undefined {
  return roomUserToSocket.get(roomId)?.get(userId);
}

function setUserSocket(roomId: string, userId: string, socketId: string) {
  if (!roomUserToSocket.has(roomId)) roomUserToSocket.set(roomId, new Map());
  roomUserToSocket.get(roomId)!.set(userId, socketId);
}

function removeUserSocket(roomId: string, userId: string) {
  roomUserToSocket.get(roomId)?.delete(userId);
}

io.on('connection', (socket) => {
  console.log(`[socket] connected ${socket.id}`);
  socket.emit('socket:connected', { id: socket.id });

  socket.on('room:join', async (payload) => {
    try {
      const { roomId, user } = payload ?? {};
      if (!roomId || !user?.id || !user?.name) {
        socket.emit('room:error', { message: 'Invalid room:join payload' });
        return;
      }
      const room = await addUserToRoom(roomId, user);
      socket.join(room.roomId);
      socketIndex.set(socket.id, { roomId: room.roomId, userId: user.id });
      setUserSocket(room.roomId, user.id, socket.id);
      socket.emit('room:joined', {
        message: `Joined room ${room.roomId}`,
        files: room.files,
        active: getActiveFiles(room.roomId),
        roomName: room.name ?? '',
        roomDescription: room.description ?? '',
      });
      io.to(room.roomId).emit('room:users', getPresence(room.roomId));
      socket.to(room.roomId).emit('chat:message', { id: Date.now().toString(), sender: 'system', message: `${user.name} joined`, timestamp: Date.now(), system: true });
    } catch (err) {
      console.error('[socket] room:join error', err);
      socket.emit('room:error', { message: 'Failed to join room' });
    }
  });

  socket.on('room:leave', ({ roomId, userId }) => {
    const user = getPresence(roomId).find((u) => u.id === userId);
    removeUserFromRoom(roomId, userId);
    removeUserSocket(roomId, userId);
    socket.leave(roomId);
    io.to(roomId).emit('room:users', getPresence(roomId));
    io.to(roomId).emit('chat:message', { id: Date.now().toString(), sender: 'system', message: `${user?.name || 'user'} left`, timestamp: Date.now(), system: true });
    socketIndex.delete(socket.id);
  });

  socket.on('disconnect', () => {
    const info = socketIndex.get(socket.id);
    if (info) {
      const user = getPresence(info.roomId).find((u) => u.id === info.userId);
      removeUserFromRoom(info.roomId, info.userId);
      removeUserSocket(info.roomId, info.userId);
      io.to(info.roomId).emit('room:users', getPresence(info.roomId));
      io.to(info.roomId).emit('chat:message', { id: Date.now().toString(), sender: 'system', message: `${user?.name || 'user'} disconnected`, timestamp: Date.now(), system: true });
      io.to(info.roomId).emit('webrtc:user-left', { userId: info.userId });
      socketIndex.delete(socket.id);
    }
    console.log(`[socket] disconnected ${socket.id}`);
  });

  socket.on('editor:update', async (payload) => {
    try {
      const { roomId, fileId, content, userId } = payload ?? {};
      if (!roomId || !fileId) return;
      const presence = getPresence(roomId);
      const user = presence.find((u) => u.id === userId);
      if (user?.role === 'viewer') return;
      await updateFileContent(roomId, fileId, content ?? '');
      socket.to(roomId).emit('editor:update', { fileId, content, userId });
    } catch (err) {
      console.error('[socket] editor:update error', err);
    }
  });

  socket.on('cursor:update', ({ roomId, userId, lineNumber, column, color }) => {
    socket.to(roomId).emit('cursor:update', { userId, lineNumber, column, color });
  });

  socket.on('chat:message', ({ roomId, message }) => {
    socket.to(roomId).emit('chat:message', message);
  });

  const getCurrentUserId = () => socketIndex.get(socket.id)?.userId;
  const isViewer = (roomId: string) => {
    const userId = getCurrentUserId();
    return userId ? getPresence(roomId).find((u) => u.id === userId)?.role === 'viewer' : true;
  };

  socket.on('file:create', async ({ roomId, file }) => {
    if (!roomId || isViewer(roomId)) return;
    const files = await createFile(roomId, file);
    io.to(roomId).emit('files:updated', files);
  });

  socket.on('file:delete', async ({ roomId, fileId }) => {
    if (!roomId || isViewer(roomId)) return;
    const files = await deleteFile(roomId, fileId);
    io.to(roomId).emit('files:updated', files);
  });

  socket.on('file:rename', async ({ roomId, fileId, name }) => {
    if (!roomId || isViewer(roomId)) return;
    const files = await renameFile(roomId, fileId, name);
    io.to(roomId).emit('files:updated', files);
  });

  socket.on('file:active', ({ roomId, userId, fileId }) => {
    setActiveFileForUser(roomId, userId, fileId);
    io.to(roomId).emit('file:active', { userId, fileId });
  });

  socket.on('file:lock', ({ roomId, fileId, userId }) => {
    if (!roomId || isViewer(roomId)) return;
    const locks = lockFile(roomId, fileId, userId);
    io.to(roomId).emit('file:locks', locks);
  });

  socket.on('file:unlock', ({ roomId, fileId }) => {
    const locks = unlockFile(roomId, fileId);
    io.to(roomId).emit('file:locks', locks);
  });

  socket.on('version:request', async ({ roomId }) => {
    const room = await ensureRoom(roomId);
    socket.emit('version:list', room.versions);
  });

  socket.on('version:save', async ({ roomId }) => {
    const list = await saveVersionNow(roomId);
    io.to(roomId).emit('version:list', list);
  });

  socket.on('version:restore', async ({ roomId, versionId }) => {
    const files = await restoreVersion(roomId, versionId);
    io.to(roomId).emit('files:updated', files);
  });

  // WebRTC signaling: client sends "to" as userId; server resolves to socketId and adds fromUserId for peer keying
  socket.on('webrtc:offer', ({ roomId, to: targetUserId, offer }) => {
    const targetSocketId = getSocketIdForUser(roomId, targetUserId);
    const fromUserId = socketIndex.get(socket.id)?.userId;
    if (targetSocketId && fromUserId) io.to(targetSocketId).emit('webrtc:offer', { from: socket.id, fromUserId, offer });
  });

  socket.on('webrtc:answer', ({ roomId, to: targetUserId, answer }) => {
    const targetSocketId = getSocketIdForUser(roomId, targetUserId);
    const fromUserId = socketIndex.get(socket.id)?.userId;
    if (targetSocketId && fromUserId) io.to(targetSocketId).emit('webrtc:answer', { from: socket.id, fromUserId, answer });
  });

  socket.on('webrtc:ice-candidate', ({ roomId, to: targetUserId, candidate }) => {
    const targetSocketId = getSocketIdForUser(roomId, targetUserId);
    const fromUserId = socketIndex.get(socket.id)?.userId;
    if (targetSocketId && fromUserId) io.to(targetSocketId).emit('webrtc:ice-candidate', { from: socket.id, fromUserId, candidate });
  });

  socket.on('webrtc:user-joined', ({ roomId, userId }) => {
    socket.to(roomId).emit('webrtc:user-joined', { userId });
  });

  socket.on('typing:start', ({ roomId, userId }) => {
    socket.to(roomId).emit('typing:update', { userId, typing: true });
  });

  socket.on('typing:stop', ({ roomId, userId }) => {
    socket.to(roomId).emit('typing:update', { userId, typing: false });
  });
});

const start = async () => {
  try {
    await connectDb();
    await seedDatabase();
  } catch (error) {
    if (env.isProduction) {
      throw error;
    }
    console.warn('Starting server without DB connectivity in development mode.');
  }

  server.listen(env.port, () => {
    console.log(`Server running on port ${env.port}`);
  });
};

start().catch((error) => {
  console.error('Fatal startup error:', error);
  process.exit(1);
});
