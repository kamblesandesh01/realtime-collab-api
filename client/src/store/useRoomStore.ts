import { create } from 'zustand';
import { nanoid } from '../lib/utils';

export type UserRole = 'owner' | 'editor' | 'viewer';

export interface PresenceUser {
  id: string;
  name: string;
  role: UserRole;
  color: string;
  isOnline: boolean;
  avatar?: string;
}

export interface RoomFile {
  id: string;
  name: string;
  language: string;
  content: string;
  fsHandle?: FileSystemFileHandle; // For local file system access
  isDirty?: boolean; // Unsaved changes indicator
  savedContent?: string; // Last saved content for comparison
}

export interface ChatMessage {
  id: string;
  sender: string;
  message: string;
  timestamp: number;
  system?: boolean;
}

interface RoomState {
  roomId: string | null;
  roomName: string;
  roomDescription: string;
  user: PresenceUser | null;
  presence: PresenceUser[];
  files: RoomFile[];
  activeFileId: string | null;
  messages: ChatMessage[];
  cursors: Record<string, { lineNumber: number; column: number; color: string }>;
  typingUsers: Set<string>;
  locks?: Record<string, string>;
  setRoom: (roomId: string) => void;
  setRoomInfo: (name: string, description: string) => void;
  setUser: (user: PresenceUser) => void;
  setPresence: (users: PresenceUser[]) => void;
  setFiles: (files: RoomFile[]) => void;
  addFile: (file: Partial<RoomFile>) => void;
  renameFile: (id: string, name: string) => void;
  deleteFile: (id: string) => void;
  updateFileContent: (id: string, content: string) => void;
  setActiveFile: (id: string | null) => void;
  addMessage: (message: ChatMessage) => void;
  setCursor: (userId: string, payload: { lineNumber: number; column: number; color: string }) => void;
  setTyping: (userId: string, isTyping: boolean) => void;
  setLocks: (locks: Record<string, string>) => void;
  markFileDirty: (id: string, isDirty: boolean) => void;
  saveFile: (id: string) => void; // Mark file as saved
  reset: () => void;
}

export const useRoomStore = create<RoomState>((set) => ({
  roomId: null,
  roomName: '',
  roomDescription: '',
  user: null,
  presence: [],
  files: [
    { id: 'file-root', name: 'index.ts', language: 'typescript', content: '// Start coding together!\n' },
  ],
  activeFileId: 'file-root',
  messages: [],
  cursors: {},
  typingUsers: new Set(),
  locks: {},
  setRoom: (roomId) => set({ roomId }),
  setRoomInfo: (roomName, roomDescription) => set({ roomName, roomDescription }),
  setUser: (user) => set({ user }),
  setPresence: (presence) => set({ presence }),
  setFiles: (files) => set({ files }),
  addFile: (file) =>
    set((state) => ({
      files: [...state.files, { id: nanoid(), name: file.name ?? 'untitled.ts', language: file.language ?? 'typescript', content: file.content ?? '' }],
    })),
  renameFile: (id, name) =>
    set((state) => ({ files: state.files.map((f) => (f.id === id ? { ...f, name } : f)) })),
  deleteFile: (id) =>
    set((state) => ({
      files: state.files.filter((f) => f.id !== id),
      activeFileId: state.activeFileId === id ? state.files[0]?.id ?? null : state.activeFileId,
    })),
  updateFileContent: (id, content) =>
    set((state) => ({ files: state.files.map((f) => (f.id === id ? { ...f, content } : f)) })),
  setActiveFile: (id) => set({ activeFileId: id }),
  addMessage: (message) => set((state) => ({ messages: [...state.messages, message] })),
  setCursor: (userId, payload) => set((state) => ({ cursors: { ...state.cursors, [userId]: payload } })),
  setTyping: (userId, isTyping) =>
    set((state) => {
      const typingUsers = new Set(state.typingUsers);
      if (isTyping) typingUsers.add(userId);
      else typingUsers.delete(userId);
      return { typingUsers };
    }),
  setLocks: (locks) => set({ locks }),
  markFileDirty: (id, isDirty) =>
    set((state) => ({
      files: state.files.map((f) => (f.id === id ? { ...f, isDirty } : f)),
    })),
  saveFile: (id) =>
    set((state) => ({
      files: state.files.map((f) => (f.id === id ? { ...f, isDirty: false, savedContent: f.content } : f)),
    })),
  reset: () =>
    set({
      roomId: null,
      roomName: '',
      roomDescription: '',
      user: null,
      presence: [],
      files: [{ id: 'file-root', name: 'index.ts', language: 'typescript', content: '// Start coding together!\n' }],
      activeFileId: 'file-root',
      messages: [],
      cursors: {},
      typingUsers: new Set(),
      locks: {},
    }),
}));
