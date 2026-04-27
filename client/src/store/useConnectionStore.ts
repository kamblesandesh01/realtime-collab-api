import { create } from 'zustand';

export type ConnectionStatus = 'connected' | 'disconnected' | 'reconnecting' | 'error';

interface ConnectionState {
  status: ConnectionStatus;
  error: string | null;
  setConnected: () => void;
  setDisconnected: () => void;
  setReconnecting: () => void;
  setError: (message: string) => void;
  clearError: () => void;
}

export const useConnectionStore = create<ConnectionState>((set) => ({
  status: 'disconnected',
  error: null,
  setConnected: () => set({ status: 'connected', error: null }),
  setDisconnected: () => set({ status: 'disconnected' }),
  setReconnecting: () => set({ status: 'reconnecting', error: null }),
  setError: (message) => set({ status: 'error', error: message }),
  clearError: () => set((s) => (s.status === 'error' ? { status: 'disconnected', error: null } : {})),
}));
