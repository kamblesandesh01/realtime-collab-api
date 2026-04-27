import { FormEvent, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { randomColor } from '../lib/utils';
import { PresenceUser, useRoomStore } from '../store/useRoomStore';

const API_BASE = import.meta.env.VITE_API_URL || (import.meta.env.VITE_SOCKET_URL ? new URL(import.meta.env.VITE_SOCKET_URL).origin : '');

interface Props {
  onJoin: () => void;
}

const RoomGate = ({ onJoin }: Props) => {
  const [mode, setMode] = useState<'join' | 'create'>('join');
  const [roomId, setRoomId] = useState('');
  const [roomName, setRoomName] = useState('');
  const [roomDescription, setRoomDescription] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<'editor' | 'viewer'>('editor');
  const [creating, setCreating] = useState(false);
  const [logoLoadFailed, setLogoLoadFailed] = useState(false);
  const logoUrl = import.meta.env.VITE_BRAND_LOGO_URL || '/sandesh-logo.png';
  const setRoom = useRoomStore((s) => s.setRoom);
  const setRoomInfo = useRoomStore((s) => s.setRoomInfo);
  const setUser = useRoomStore((s) => s.setUser);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('room');
    if (q) setRoomId(q);
  }, []);

  const handleCreateRoom = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      const res = await fetch(`${API_BASE}/api/rooms`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: roomName.trim() || undefined, description: roomDescription.trim() || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create room');
      setRoom(data.roomId);
      setRoomInfo(data.name ?? '', data.description ?? '');
      const user: PresenceUser = {
        id: crypto.randomUUID(),
        name: name.trim(),
        role: 'editor',
        color: randomColor(),
        isOnline: true,
      };
      setUser(user);
      onJoin();
      toast.success('Room created');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to create room');
    } finally {
      setCreating(false);
    }
  };

  const handleJoin = (e: FormEvent) => {
    e.preventDefault();
    if (!roomId.trim() || !name.trim()) return;
    setRoom(roomId.trim());
    const user: PresenceUser = {
      id: crypto.randomUUID(),
      name: name.trim(),
      role,
      color: randomColor(),
      isOnline: true,
    };
    setUser(user);
    onJoin();
  };

  return (
    <div className="min-h-screen bg-surface flex flex-col items-center justify-center px-4 py-8">
      {/* Main Content */}
      <div className="w-full max-w-md space-y-8">
        {/* Logo/Brand Section */}
        <div className="text-center space-y-2">
          {!logoLoadFailed ? (
            <img
              src={logoUrl}
              alt="Sandesh logo"
              className="inline-flex w-20 h-20 rounded-full border border-gray-200 object-cover shadow-sm"
              onError={() => setLogoLoadFailed(true)}
            />
          ) : (
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-blue-100 text-blue-600 font-bold text-2xl border border-gray-200 shadow-sm">
              SK
            </div>
          )}
        </div>

        {/* Toggle Create / Join */}
        <div className="flex gap-2 p-1 bg-gray-100 rounded-lg w-full max-w-md mx-auto">
          <button
            type="button"
            onClick={() => setMode('join')}
            className={`flex-1 py-2 rounded-md text-sm font-medium ${mode === 'join' ? 'bg-white shadow text-gray-900' : 'text-gray-600'}`}
          >
            Join room
          </button>
          <button
            type="button"
            onClick={() => setMode('create')}
            className={`flex-1 py-2 rounded-md text-sm font-medium ${mode === 'create' ? 'bg-white shadow text-gray-900' : 'text-gray-600'}`}
          >
            Create room
          </button>
        </div>

        {/* Form Card */}
        <form
          onSubmit={mode === 'create' ? handleCreateRoom : handleJoin}
          className="bg-white border border-gray-200 rounded-xl p-8 space-y-6 shadow-md hover:shadow-lg transition-shadow duration-300"
        >
          <div className="space-y-2 pb-6 border-b border-gray-100">
            <h1 className="text-4xl font-extrabold text-gray-950 tracking-tight leading-tight">
              {mode === 'create' ? 'Create a Room' : 'Join a Room'}
            </h1>
            <p className="text-base text-gray-600 leading-relaxed max-w-sm">
              {mode === 'create'
                ? 'Create a new room and invite others with the link.'
                : 'Collaborate in real-time with your team. Share code, ideas, and feedback instantly.'}
            </p>
          </div>

          <div className="space-y-5">
            {mode === 'create' ? (
              <>
                <div className="space-y-2">
                  <label htmlFor="roomName" className="block text-sm font-semibold text-gray-900">
                    Room name (optional)
                  </label>
                  <input
                    id="roomName"
                    type="text"
                    className="w-full bg-white border border-gray-300 rounded-lg px-4 py-3 text-sm text-gray-900 placeholder-gray-400"
                    placeholder="e.g., Frontend sprint"
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="roomDescription" className="block text-sm font-semibold text-gray-900">
                    Description (optional)
                  </label>
                  <input
                    id="roomDescription"
                    type="text"
                    className="w-full bg-white border border-gray-300 rounded-lg px-4 py-3 text-sm text-gray-900 placeholder-gray-400"
                    placeholder="e.g., React components review"
                    value={roomDescription}
                    onChange={(e) => setRoomDescription(e.target.value)}
                  />
                </div>
              </>
            ) : (
              <div className="space-y-2">
                <label htmlFor="roomId" className="block text-sm font-semibold text-gray-900">
                  Room ID
                </label>
                <input
                  id="roomId"
                  type="text"
                  className="w-full bg-white border border-gray-300 rounded-lg px-4 py-3 text-sm text-gray-900 placeholder-gray-400 transition duration-200 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                  placeholder="e.g., workspace-1 or paste from invite link"
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value)}
                  required
                />
                <p className="text-xs text-gray-500 font-medium">Paste room ID or use the link shared with you</p>
              </div>
            )}

            <div className="space-y-2">
              <label htmlFor="name" className="block text-sm font-semibold text-gray-900">
                Your Name
              </label>
              <input
                id="name"
                type="text"
                className="w-full bg-white border border-gray-300 rounded-lg px-4 py-3 text-sm text-gray-900 placeholder-gray-400 transition duration-200 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                placeholder="e.g., Alice Johnson"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <p className="text-xs text-gray-500 font-medium">Other participants will see this name</p>
            </div>

            {mode === 'join' && (
              <div className="space-y-2">
                <label htmlFor="role" className="block text-sm font-semibold text-gray-900">
                  Your Role
                </label>
                <div className="relative">
                  <select
                    id="role"
                    className="w-full bg-white border border-gray-300 rounded-lg px-4 py-3 text-sm text-gray-900 transition duration-200 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 appearance-none cursor-pointer pr-10"
                    value={role}
                    onChange={(e) => setRole(e.target.value as 'editor' | 'viewer')}
                  >
                    <option value="editor" className="text-gray-900">Editor - Can edit files and chat</option>
                    <option value="viewer" className="text-gray-900">Viewer - Read-only access</option>
                  </select>
                  <div className="pointer-events-none absolute right-3 top-1/2 transform -translate-y-1/2">
                    <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                    </svg>
                  </div>
                </div>
                <p className="text-xs text-gray-500 font-medium">Choose your access level</p>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={creating}
            className="w-full bg-blue-600 hover:bg-blue-700 active:bg-blue-800 disabled:opacity-50 text-white font-semibold py-3 px-4 rounded-lg transition duration-200 shadow-sm hover:shadow-md active:shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
          >
            {mode === 'create' ? (creating ? 'Creating…' : 'Create Room') : 'Enter Room'}
          </button>

          {/* Footer Text */}
          <div className="pt-2 border-t border-gray-100 text-center">
            <p className="text-xs text-gray-600 font-medium">
              🚀 No sign-up required • Instant setup
            </p>
          </div>
        </form>

        {/* Bottom Footer */}
        <p className="text-center text-xs text-gray-500">
          Built for seamless team collaboration
        </p>
      </div>
    </div>
  );
};

export default RoomGate;
