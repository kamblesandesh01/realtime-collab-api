import { useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Toaster } from 'react-hot-toast';
import ChatPanel from './components/ChatPanel';
import EditorPane from './components/EditorPane';
import FileTree from './components/FileTree';
import MediaPanel from './components/MediaPanel';
import RoomGate from './components/RoomGate';
import VersionHistory from './components/VersionHistory';
import { useRoomSocket } from './hooks/useRoomSocket';
import { useConnectionStore } from './store/useConnectionStore';
import { useRoomStore } from './store/useRoomStore';
import { useThemeStore } from './store/useThemeStore';
import { downloadAllAsZip, downloadCurrentFile } from './lib/exportFiles';
import { saveRoomDraft } from './lib/roomDraft';

const App = () => {
  const { roomId, roomName, user, presence, files, activeFileId } = useRoomStore();
  const { sendCursor, sendEditorUpdate } = useRoomSocket();
  const [joined, setJoined] = useState(false);
  const connectionStatus = useConnectionStore((s) => s.status);
  const { theme, setTheme } = useThemeStore();
  const [exportOpen, setExportOpen] = useState(false);
  const firstSaveSkippedRef = useRef(false);
  const [logoLoadFailed, setLogoLoadFailed] = useState(false);
  const logoUrl = import.meta.env.VITE_BRAND_LOGO_URL || '/sandesh-logo.png';

  const onlineCount = useMemo(() => presence.filter((p) => p.isOnline).length, [presence]);
  const displayName = roomName?.trim() || roomId || 'Room';
  const activeFile = useMemo(() => files.find((f) => f.id === activeFileId) ?? files[0], [files, activeFileId]);

  const copyRoomLink = () => {
    const url = new URL(window.location.href);
    url.searchParams.set('room', roomId || '');
    navigator.clipboard.writeText(url.toString()).then(
      () => toast.success('Link copied to clipboard'),
      () => toast.error('Could not copy')
    );
  };

  useEffect(() => {
    firstSaveSkippedRef.current = false;
  }, [roomId]);

  useEffect(() => {
    if (!joined || !roomId || !user) return;
    // Avoid writing default placeholder state on initial mount.
    if (!firstSaveSkippedRef.current) {
      firstSaveSkippedRef.current = true;
      return;
    }
    saveRoomDraft(roomId, files, activeFileId ?? null);
  }, [joined, roomId, user, files, activeFileId]);

  if (!roomId || !user || !joined) {
    return <RoomGate onJoin={() => setJoined(true)} />;
  }

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 flex flex-col">
      <Toaster />

      {/* Connection status banner */}
      {connectionStatus !== 'connected' && (
        <div
          className={`px-4 py-2 text-center text-sm font-medium ${
            connectionStatus === 'error'
              ? 'bg-red-100 text-red-800'
              : connectionStatus === 'reconnecting'
                ? 'bg-amber-100 text-amber-800'
                : 'bg-gray-200 text-gray-700'
          }`}
        >
          {connectionStatus === 'reconnecting' && 'Reconnecting…'}
          {connectionStatus === 'disconnected' && 'Disconnected. Reconnecting…'}
          {connectionStatus === 'error' && 'Connection failed. Check your network.'}
        </div>
      )}

      {/* Header */}
      <header className="border-b border-gray-200 bg-white px-6 py-4 shadow-sm">
        <div className="max-w-full mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            {!logoLoadFailed ? (
              <img
                src={logoUrl}
                alt="Sandesh logo"
                className="h-12 w-12 rounded-full border border-gray-200 object-cover"
                onError={() => setLogoLoadFailed(true)}
              />
            ) : (
              <div className="h-12 w-12 rounded-full border border-gray-300 bg-gray-100 text-sm font-bold text-gray-600 flex items-center justify-center">
                SK
              </div>
            )}
            <div>
              <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Collaboration Room</div>
              <div className="text-2xl font-bold text-gray-900 mt-1 font-mono truncate max-w-[200px]" title={roomId || ''}>
                {displayName}
              </div>
            </div>
            <button
              type="button"
              onClick={copyRoomLink}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-700 text-sm font-medium transition-colors"
              title="Copy invite link"
            >
              <span aria-hidden>🔗</span>
              Copy link
            </button>
          </div>

          <div className="flex items-center gap-3">
            {/* Theme */}
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value as 'light' | 'vs-dark')}
              className="text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              title="Editor theme"
            >
              <option value="light">Light</option>
              <option value="vs-dark">Dark</option>
            </select>

            {/* Export */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setExportOpen((o) => !o)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-700 text-sm font-medium"
              >
                Export ▾
              </button>
              {exportOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setExportOpen(false)} />
                  <div className="absolute right-0 top-full mt-1 py-1 bg-white border border-gray-200 rounded-lg shadow-lg z-20 min-w-[160px]">
                    <button
                      type="button"
                      className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                      disabled={!activeFile}
                      onClick={() => {
                        if (activeFile) downloadCurrentFile(activeFile);
                        setExportOpen(false);
                      }}
                    >
                      Download current file
                    </button>
                    <button
                      type="button"
                      className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                      onClick={() => {
                        downloadAllAsZip(files);
                        setExportOpen(false);
                      }}
                    >
                      Download all as ZIP
                    </button>
                  </div>
                </>
              )}
            </div>

            <VersionHistory />
            
            <div className="flex items-center gap-6 border-l border-gray-200 pl-6">
              {/* Current User */}
              <div className="flex flex-col">
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">You</span>
                <span className="text-sm text-gray-900 font-medium mt-1">{user.name}</span>
              </div>

              {/* Online Count */}
              <div className="flex flex-col items-center">
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Online</span>
                <div className="flex items-center gap-1.5 mt-1">
                  <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                  <span className="text-sm text-gray-900 font-medium">{onlineCount}</span>
                </div>
              </div>

              {/* Presence Avatars */}
              <div className="flex items-center gap-1">
                {presence.slice(0, 3).map((p) => (
                  <div
                    key={p.id}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white"
                    style={{ backgroundColor: p.color }}
                    title={p.name}
                  >
                    {p.name.charAt(0).toUpperCase()}
                  </div>
                ))}
                {presence.length > 3 && (
                  <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-gray-600 bg-gray-200">
                    +{presence.length - 3}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 grid grid-cols-12 gap-4 p-6 max-w-full overflow-hidden">
        {/* Left Panel - File Explorer */}
        <section className="col-span-2 min-h-0">
          <FileTree />
        </section>

        {/* Center Panel - Editor */}
        <section className="col-span-7 min-h-0">
          <EditorPane onContentChange={sendEditorUpdate} onCursorChange={sendCursor} />
        </section>

        {/* Right Panel - Chat & Media */}
        <section className="col-span-3 flex flex-col gap-4 min-h-0">
          <div className="flex-1 min-h-0">
            <ChatPanel />
          </div>
          <div className="flex-shrink-0">
            <div className="bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-md transition-shadow duration-200 overflow-hidden">
              <MediaPanel />
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-gray-200 bg-white px-6 py-3 text-xs text-gray-600">
        <div className="max-w-full mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>Sandesh Sanjay Kamble</span>
          <div className="flex items-center gap-3">
            <a className="hover:text-blue-600" href="https://github.com" target="_blank" rel="noreferrer">
              GitHub
            </a>
            <a className="hover:text-blue-600" href="https://www.linkedin.com/in/sandesh-sanjay-kamble/" target="_blank" rel="noreferrer">
              LinkedIn
            </a>
            <a className="hover:text-blue-600" href="mailto:sandeshsanjaykamble52@gmail.com">
              sandeshsanjaykamble52@gmail.com
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;
