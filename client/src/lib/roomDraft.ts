import type { RoomFile } from '../store/useRoomStore';

type StoredRoomFile = Omit<RoomFile, 'fsHandle'>;

interface RoomDraft {
  files: StoredRoomFile[];
  activeFileId: string | null;
  updatedAt: number;
}

const keyForRoom = (roomId: string) => `rt-collab:draft:${roomId}`;

export const saveRoomDraft = (roomId: string, files: RoomFile[], activeFileId: string | null) => {
  try {
    // FileSystem handles are not reliably serializable; persist only plain file data.
    const serializableFiles: StoredRoomFile[] = files.map(({ fsHandle, ...safe }) => safe);
    const payload: RoomDraft = { files: serializableFiles, activeFileId, updatedAt: Date.now() };
    localStorage.setItem(keyForRoom(roomId), JSON.stringify(payload));
  } catch {
    // Ignore storage failures (quota, private mode, etc.)
  }
};

export const loadRoomDraft = (roomId: string): RoomDraft | null => {
  try {
    const raw = localStorage.getItem(keyForRoom(roomId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RoomDraft;
    if (!Array.isArray(parsed.files)) return null;
    parsed.files = parsed.files
      .filter((f) => f && typeof f.id === 'string' && typeof f.name === 'string')
      .map((f) => ({
        id: f.id,
        name: f.name,
        language: typeof f.language === 'string' ? f.language : 'typescript',
        content: typeof f.content === 'string' ? f.content : '',
        isDirty: Boolean(f.isDirty),
        savedContent: typeof f.savedContent === 'string' ? f.savedContent : undefined,
      }));
    if (parsed.files.length === 0) return null;
    return parsed;
  } catch {
    return null;
  }
};
