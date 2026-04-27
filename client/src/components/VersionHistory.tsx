import { useState } from 'react';
import { useRoomStore } from '../store/useRoomStore';
import { getSocket } from '../lib/socket';
import { useRoomSocket } from '../hooks/useRoomSocket';

interface Version {
  id: string;
  createdAt: string;
  files: Array<{ id: string; name: string; language: string; content: string }>;
}

const VersionHistory = () => {
  const { roomId } = useRoomStore();
  const [versions, setVersions] = useState<Version[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const { saveVersion, restoreVersion } = useRoomSocket();

  const loadVersions = () => {
    const socket = getSocket();
    socket.emit('version:request', { roomId });
    socket.once('version:list', (list: Version[]) => {
      setVersions(list);
      setIsOpen(true);
    });
  };

  const handleRestore = (version: Version) => {
    restoreVersion(version.id);
    setIsOpen(false);
  };

  return (
    <div className="relative">
      <div className="flex gap-2">
        <button
          onClick={loadVersions}
          className="bg-accent hover:bg-accentMuted text-white px-3 py-1 rounded text-xs font-medium"
        >
          Version History
        </button>
        <button
          onClick={saveVersion}
          className="bg-accent hover:bg-accentMuted text-white px-3 py-1 rounded text-xs font-medium"
          title="Save snapshot"
        >
          Save
        </button>
      </div>

      {isOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setIsOpen(false)}>
          <div
            className="bg-panel border border-border rounded-xl p-6 w-full max-w-2xl max-h-[80vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-text">Version History</h2>
              <button onClick={() => setIsOpen(false)} className="text-gray-500 hover:text-text">
                ✕
              </button>
            </div>

            {versions.length === 0 && <p className="text-gray-500 text-sm">No versions saved yet</p>}

            <div className="space-y-3">
              {versions.map((version) => (
                <div key={version.id} className="bg-surface border border-border rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-sm">
                      <div className="font-medium text-text">{new Date(version.createdAt).toLocaleString()}</div>
                      <div className="text-xs text-gray-500">{version.files.length} file(s)</div>
                    </div>
                    <button
                      onClick={() => handleRestore(version)}
                      className="bg-accent hover:bg-accentMuted text-white px-3 py-1 rounded text-xs font-medium"
                    >
                      Restore
                    </button>
                  </div>
                  <div className="text-xs text-gray-600 space-y-1">
                    {version.files.map((file) => (
                      <div key={file.id}>
                        {file.name} ({file.language}) - {file.content.length} chars
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default VersionHistory;
