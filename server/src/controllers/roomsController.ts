import { Request, Response } from 'express';
import { ensureRoom, getVersions } from '../services/roomStore.js';

export const createRoom = async (req: Request, res: Response) => {
  const { name, description } = req.body ?? {};
  const room = await ensureRoom(undefined, { name, description });
  return res.status(201).json({ roomId: room.roomId, name: room.name ?? '', description: room.description ?? '' });
};

export const getRoom = async (req: Request, res: Response) => {
  const { roomId } = req.params;
  const room = await ensureRoom(roomId);
  return res.json({
    roomId: room.roomId,
    name: room.name ?? '',
    description: room.description ?? '',
    files: room.files,
    users: Array.from(room.users.values()),
  });
};

export const listVersions = async (req: Request, res: Response) => {
  const { roomId } = req.params;
  const versions = getVersions(roomId);
  return res.json({ roomId, versions });
};
