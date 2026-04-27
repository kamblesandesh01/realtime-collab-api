import { io, Socket } from 'socket.io-client';
import toast from 'react-hot-toast';
import { useConnectionStore } from '../store/useConnectionStore';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:4000';

let socket: Socket | null = null;

export const getSocket = (): Socket => {
  if (!socket) {
    socket = io(SOCKET_URL, {
      autoConnect: true,
      transports: ['websocket'],
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 500,
      reconnectionDelayMax: 3000,
    });

    socket.on('connect', () => {
      const wasReconnecting = useConnectionStore.getState().status === 'reconnecting' || useConnectionStore.getState().status === 'error';
      useConnectionStore.getState().setConnected();
      if (wasReconnecting) toast.success('Reconnected');
      console.log('[socket] connected', socket?.id);
    });

    socket.on('disconnect', (reason) => {
      useConnectionStore.getState().setDisconnected();
      console.log('[socket] disconnected', reason);
    });

    socket.io.on('reconnect_attempt', () => {
      useConnectionStore.getState().setReconnecting();
    });

    socket.on('connect_error', (err) => {
      useConnectionStore.getState().setError(err.message);
      console.warn('[socket] connect_error', err.message);
      toast.error('Connection failed. Retrying…', { id: 'socket-error', duration: 4000 });
    });
  }
  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
