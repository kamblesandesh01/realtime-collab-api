import { useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import { getSocket } from '../lib/socket';
import { loadRoomDraft } from '../lib/roomDraft';
import { ChatMessage, useRoomStore } from '../store/useRoomStore';

interface CursorPayload {
  userId: string;
  lineNumber: number;
  column: number;
  color: string;
}

interface EditorPayload {
  fileId: string;
  content: string;
}

export const useRoomSocket = () => {
  const store = useRoomStore();
  const socketRef = useRef(getSocket());
  const debounceRef = useRef<Record<string, number>>({});
  const prevPresenceRef = useRef<Map<string, boolean>>(new Map());
  const listenerCleanupRef = useRef(false);
  const joinedRoomIdRef = useRef<string | null>(null); // Only show "You joined" once per room (avoids spam on reconnect)

  useEffect(() => {
    const socket = socketRef.current;
    if (!store.roomId || !store.user) return;

    // Prevent duplicate listener registration
    if (listenerCleanupRef.current) return;
    listenerCleanupRef.current = true;

    // avoid duplicate joins on reconnect
    const handleRoomJoin = () => {
      socket.emit('room:join', { roomId: store.roomId, user: store.user });
    };

    if (socket.connected) {
      handleRoomJoin();
    } else {
      socket.once('connect', handleRoomJoin);
    }

    // Handler for room joined event - user gets file list and initial data
    const handleRoomJoined = (payload: any) => {
      if (payload.roomName !== undefined || payload.roomDescription !== undefined) {
        store.setRoomInfo(payload.roomName ?? '', payload.roomDescription ?? '');
      }
      if (payload.files && store.roomId) {
        const draft = loadRoomDraft(store.roomId);
        if (draft?.files?.length) {
          store.setFiles(draft.files);
          store.setActiveFile(draft.activeFileId ?? draft.files[0]?.id ?? null);
        } else {
          store.setFiles(payload.files);
          store.setActiveFile(payload.files[0]?.id ?? null);
        }
      }
      // Show "You joined the room" only once per room in this app session.
      // This avoids duplicate messages from reconnects or React StrictMode re-mounts.
      if (joinedRoomIdRef.current !== store.roomId) {
        const latest = useRoomStore.getState().messages.at(-1);
        const isSameSystemJoin =
          !!latest &&
          latest.system === true &&
          latest.sender === 'system' &&
          latest.message === 'You joined the room' &&
          Date.now() - latest.timestamp < 3000;

        joinedRoomIdRef.current = store.roomId ?? null;
        if (!isSameSystemJoin) {
          store.addMessage({
            id: Date.now().toString(),
            sender: 'system',
            message: 'You joined the room',
            timestamp: Date.now(),
            system: true,
          });
        }
      }
    };

    // Handler for editor updates
    const handleEditorUpdate = (payload: EditorPayload) => {
      const { activeFileId } = useRoomStore.getState();
      if (payload.fileId === activeFileId) {
        store.updateFileContent(payload.fileId, payload.content);
      }
    };

    // Handler for cursor updates
    const handleCursorUpdate = (payload: CursorPayload) => {
      store.setCursor(payload.userId, { lineNumber: payload.lineNumber, column: payload.column, color: payload.color });
    };

    // Handler for chat messages - use functional state update to avoid stale state
    const handleChatMessage = (message: ChatMessage) => {
      store.addMessage(message);
    };

    // Handler for presence/users updates
    const handleRoomUsers = (users: any[]) => {
      if (Array.isArray(users)) {
        // Detect join/leave changes
        users.forEach((user) => {
          const prevStatus = prevPresenceRef.current.get(user.id);
          const currentStatus = user.isOnline;

          // User just joined
          if (currentStatus && !prevStatus) {
            if (user.id !== store.user?.id) {
              // Don't show toast for self join (already have system message)
              toast.success(`${user.name} joined the room`, {
                duration: 3000,
                position: 'top-right',
                style: {
                  background: '#1f2937',
                  color: '#fff',
                  border: '1px solid #374151',
                  borderRadius: '8px',
                },
              });
            }
          }
          // User just left
          else if (!currentStatus && prevStatus) {
            toast.error(`${user.name} left the room`, {
              duration: 3000,
              position: 'top-right',
              style: {
                background: '#1f2937',
                color: '#fff',
                border: '1px solid #374151',
                borderRadius: '8px',
              },
            });
          }

          prevPresenceRef.current.set(user.id, currentStatus);
        });

        store.setPresence(users);
      }
    };

    const handleFilesUpdated = (files: any) => store.setFiles(files);
    const handleFileActive = ({ userId, fileId }: any) => {
      // optionally reflect active file per user; UI can read from presence if extended
    };
    const handleFileLocks = (locks: any) => store.setLocks(locks);
    const handleTypingUpdate = ({ userId, typing }: any) => store.setTyping(userId, typing);
    const handleConnect = () => console.log('[socket] connected in room hook');
    const handleDisconnect = () => console.log('[socket] disconnected in room hook');
    const handleRoomError = (payload: { message?: string }) => {
      toast.error(payload?.message ?? 'Room error');
    };

    // Register all listeners
    socket.on('room:joined', handleRoomJoined);
    socket.on('room:error', handleRoomError);
    socket.on('editor:update', handleEditorUpdate);
    socket.on('cursor:update', handleCursorUpdate);
    socket.on('chat:message', handleChatMessage);
    socket.on('room:users', handleRoomUsers);
    socket.on('files:updated', handleFilesUpdated);
    socket.on('file:active', handleFileActive);
    socket.on('file:locks', handleFileLocks);
    socket.on('typing:update', handleTypingUpdate);
    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);

    // Cleanup function to remove all listeners
    return () => {
      socket.off('room:joined', handleRoomJoined);
      socket.off('room:error', handleRoomError);
      socket.off('editor:update', handleEditorUpdate);
      socket.off('cursor:update', handleCursorUpdate);
      socket.off('chat:message', handleChatMessage);
      socket.off('room:users', handleRoomUsers);
      socket.off('files:updated', handleFilesUpdated);
      socket.off('file:active', handleFileActive);
      socket.off('file:locks', handleFileLocks);
      socket.off('typing:update', handleTypingUpdate);
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.emit('room:leave', { roomId: store.roomId, userId: store.user?.id });
      listenerCleanupRef.current = false;
    };
  }, [store.roomId, store.user]);

  const sendChat = (text: string) => {
    const { roomId, user } = useRoomStore.getState();
    if (!roomId || !user) return;
    const message: ChatMessage = { id: Date.now().toString(), sender: user.name, message: text, timestamp: Date.now() };
    // Emit to server for broadcasting to other users
    socketRef.current.emit('chat:message', { roomId, message });
    // Add to local store immediately (optimistic update)
    store.addMessage(message);
  };

  const sendCursor = (position: { lineNumber: number; column: number }) => {
    const { roomId, user } = useRoomStore.getState();
    if (!roomId || !user) return;
    socketRef.current.emit('cursor:update', { roomId, userId: user.id, ...position, color: user.color });
  };

  const sendEditorUpdate = (fileId: string, content: string) => {
    const { roomId, user } = useRoomStore.getState();
    if (!roomId || !user) return;
    // debounce per fileId to reduce chatter
    const key = fileId;
    const prev = debounceRef.current[key];
    if (prev) window.clearTimeout(prev);
    debounceRef.current[key] = window.setTimeout(() => {
      socketRef.current.emit('editor:update', { roomId, fileId, content, userId: user.id });
      delete debounceRef.current[key];
    }, 200);
  };

  const createFile = (file: { name: string; language: string }) => {
    const { roomId } = useRoomStore.getState();
    socketRef.current.emit('file:create', { roomId, file });
  };

  const deleteFile = (fileId: string) => {
    const { roomId } = useRoomStore.getState();
    socketRef.current.emit('file:delete', { roomId, fileId });
  };

  const renameFile = (fileId: string, name: string) => {
    const { roomId } = useRoomStore.getState();
    socketRef.current.emit('file:rename', { roomId, fileId, name });
  };

  const setActiveFileRemote = (fileId: string) => {
    const { roomId, user } = useRoomStore.getState();
    if (!roomId || !user) return;
    socketRef.current.emit('file:active', { roomId, userId: user.id, fileId });
  };

  const setTyping = (isTyping: boolean) => {
    const { roomId, user } = useRoomStore.getState();
    if (!roomId || !user) return;
    socketRef.current.emit(isTyping ? 'typing:start' : 'typing:stop', { roomId, userId: user.id });
  };

  const saveVersion = () => {
    const { roomId } = useRoomStore.getState();
    if (!roomId) return;
    socketRef.current.emit('version:save', { roomId });
  };

  const restoreVersion = (versionId: string) => {
    const { roomId } = useRoomStore.getState();
    if (!roomId) return;
    socketRef.current.emit('version:restore', { roomId, versionId });
  };

  const lockFile = (fileId: string) => {
    const { roomId, user } = useRoomStore.getState();
    if (!roomId || !user) return;
    socketRef.current.emit('file:lock', { roomId, fileId, userId: user.id });
  };

  const unlockFile = (fileId: string) => {
    const { roomId } = useRoomStore.getState();
    if (!roomId) return;
    socketRef.current.emit('file:unlock', { roomId, fileId });
  };

  return { sendChat, sendCursor, sendEditorUpdate, createFile, deleteFile, renameFile, setActiveFileRemote, setTyping, saveVersion, restoreVersion, lockFile, unlockFile };
};
