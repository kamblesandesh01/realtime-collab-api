import { nanoid } from 'nanoid';
import { RoomModel, IRoomFile, IRoomVersion } from '../models/Room.js';

type UserRole = 'owner' | 'editor' | 'viewer';

export interface PresenceUser {
  id: string;
  name: string;
  role: UserRole;
  color: string;
  avatar?: string;
  isOnline: boolean;
}

export interface RoomState {
  roomId: string;
  name?: string;
  description?: string;
  files: IRoomFile[];
  versions: IRoomVersion[];
  users: Map<string, PresenceUser>;
  lockedFiles?: Map<string, string>;
  activeFileByUser?: Map<string, string>;
  lastSnapshot: number;
}

const rooms = new Map<string, RoomState>();
let dbFallbackLogged = false;

const isDbUnavailableError = (err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  return (
    message.includes('before initial connection is complete') ||
    message.includes('buffering timed out') ||
    message.includes('ECONNREFUSED') ||
    message.includes('ENOTFOUND')
  );
};

const logPersistWarning = (label: string, err: unknown) => {
  if (isDbUnavailableError(err)) {
    if (!dbFallbackLogged) {
      console.warn('[db] MongoDB unavailable in development; using in-memory room state until connection recovers.');
      dbFallbackLogged = true;
    }
    return;
  }
  console.warn(label, err);
};

const initialFile: IRoomFile = { id: 'file-root', name: 'index.ts', language: 'typescript', content: '// Start coding together!\n' };

export const ensureRoom = async (roomId?: string, options?: { name?: string; description?: string }) => {
  const id = roomId ?? nanoid(6);
  if (!rooms.has(id)) {
    try {
      const doc = await RoomModel.findOne({ roomId: id }).lean();
      if (doc) {
        rooms.set(id, {
          roomId: doc.roomId,
          name: doc.name ?? '',
          description: doc.description ?? '',
          files: Array.isArray(doc.files) && doc.files.length > 0 ? doc.files : [initialFile],
          versions: doc.versions ?? [],
          users: new Map(),
          lockedFiles: new Map(),
          activeFileByUser: new Map(),
          lastSnapshot: Date.now(),
        });
      } else {
        const name = options?.name ?? '';
        const description = options?.description ?? '';
        rooms.set(id, {
          roomId: id,
          name,
          description,
          files: [initialFile],
          versions: [],
          users: new Map(),
          lockedFiles: new Map(),
          activeFileByUser: new Map(),
          lastSnapshot: Date.now(),
        });
        await RoomModel.findOneAndUpdate(
          { roomId: id },
          { roomId: id, name, description, files: [initialFile] },
          { upsert: true },
        );
      }
    } catch (err) {
      logPersistWarning('Persist room ensure failed', err);
      rooms.set(id, {
        roomId: id,
        name: '',
        description: '',
        files: [initialFile],
        versions: [],
        users: new Map(),
        lockedFiles: new Map(),
        activeFileByUser: new Map(),
        lastSnapshot: Date.now(),
      });
    }
  }
  return rooms.get(id)!;
};

export const addUserToRoom = async (roomId: string, user: PresenceUser) => {
  const room = await ensureRoom(roomId);
  // first user becomes owner automatically
  const isFirst = room.users.size === 0;
  const role: UserRole = isFirst ? 'owner' : (user.role ?? 'editor');
  room.users.set(user.id, { ...user, role, isOnline: true });
  // default active file
  const firstFile = room.files[0]?.id;
  if (firstFile) room.activeFileByUser?.set(user.id, firstFile);
  return room;
};

export const removeUserFromRoom = (roomId: string, userId: string) => {
  const room = rooms.get(roomId);
  if (!room) return;
  room.users.delete(userId);
  return room;
};

export const getPresence = (roomId: string) => {
  const room = rooms.get(roomId);
  return room ? Array.from(room.users.values()) : [];
};

export const getFiles = (roomId: string) => {
  return rooms.get(roomId)?.files ?? [];
};

export const updateFileContent = async (roomId: string, fileId: string, content: string) => {
  const room = rooms.get(roomId);
  if (!room) return;
  // prevent edits if file is locked by another user
  const lockedBy = room.lockedFiles?.get(fileId);
  if (lockedBy && lockedBy !== 'system') {
    // allow edit if lockedBy is system snapshot; otherwise caller must enforce on client/role check on server event
  }
  room.files = room.files.map((f) => (f.id === fileId ? { ...f, content } : f));

  const now = Date.now();
  if (now - room.lastSnapshot > 30000) {
    const version: IRoomVersion = { id: nanoid(8), createdAt: new Date(), files: room.files } as IRoomVersion;
    room.versions.push(version);
    room.lastSnapshot = now;
    try {
      await RoomModel.findOneAndUpdate(
        { roomId },
        { files: room.files, $push: { versions: version } },
        { upsert: true },
      );
    } catch (err) {
      logPersistWarning('Persist version failed', err);
    }
  }
};

export const createFile = async (roomId: string, file: { name: string; language: string }) => {
  const room = await ensureRoom(roomId);
  const newFile: IRoomFile = { id: nanoid(8), name: file.name, language: file.language, content: '' };
  room.files.push(newFile);
  try {
    await RoomModel.findOneAndUpdate({ roomId }, { files: room.files });
  } catch (err) {
    logPersistWarning('Persist file create failed', err);
  }
  return room.files;
};

export const deleteFile = async (roomId: string, fileId: string) => {
  const room = rooms.get(roomId);
  if (!room) return [];
  room.files = room.files.filter((f) => f.id !== fileId);
  room.lockedFiles?.delete(fileId);
  try {
    await RoomModel.findOneAndUpdate({ roomId }, { files: room.files });
  } catch (err) {
    logPersistWarning('Persist file delete failed', err);
  }
  return room.files;
};

export const getVersions = (roomId: string) => rooms.get(roomId)?.versions ?? [];

export const renameFile = async (roomId: string, fileId: string, name: string) => {
  const room = rooms.get(roomId);
  if (!room) return [];
  room.files = room.files.map((f) => (f.id === fileId ? { ...f, name } : f));
  try {
    await RoomModel.findOneAndUpdate({ roomId }, { files: room.files });
  } catch (err) {
    logPersistWarning('Persist file rename failed', err);
  }
  return room.files;
};

export const setActiveFileForUser = (roomId: string, userId: string, fileId: string) => {
  const room = rooms.get(roomId);
  if (!room) return;
  room.activeFileByUser?.set(userId, fileId);
};

export const getActiveFiles = (roomId: string) => {
  const room = rooms.get(roomId);
  if (!room || !room.activeFileByUser) return {} as Record<string, string>;
  const result: Record<string, string> = {};
  for (const [u, f] of room.activeFileByUser.entries()) result[u] = f;
  return result;
};

export const lockFile = (roomId: string, fileId: string, userId: string) => {
  const room = rooms.get(roomId);
  if (!room) return {} as Record<string, string>;
  room.lockedFiles?.set(fileId, userId);
  return Object.fromEntries(room.lockedFiles ?? new Map());
};

export const unlockFile = (roomId: string, fileId: string) => {
  const room = rooms.get(roomId);
  if (!room) return {} as Record<string, string>;
  room.lockedFiles?.delete(fileId);
  return Object.fromEntries(room.lockedFiles ?? new Map());
};

export const saveVersionNow = async (roomId: string) => {
  const room = rooms.get(roomId);
  if (!room) return getVersions(roomId);
  const version: IRoomVersion = { id: nanoid(8), createdAt: new Date(), files: room.files } as IRoomVersion;
  room.versions.push(version);
  room.lastSnapshot = Date.now();
  try {
    await RoomModel.findOneAndUpdate(
      { roomId },
      { files: room.files, $push: { versions: version } },
      { upsert: true },
    );
  } catch (err) {
    logPersistWarning('Persist manual version failed', err);
  }
  return room.versions;
};

export const restoreVersion = async (roomId: string, versionId: string) => {
  const room = rooms.get(roomId);
  if (!room) return [] as IRoomFile[];
  const version = room.versions.find((v) => v.id === versionId);
  if (!version) return room.files;
  room.files = version.files.map((f) => ({ ...f }));
  try {
    await RoomModel.findOneAndUpdate({ roomId }, { files: room.files });
  } catch (err) {
    logPersistWarning('Persist restore failed', err);
  }
  return room.files;
};
