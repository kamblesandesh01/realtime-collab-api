import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { languages } from '../lib/utils';
import { useRoomSocket } from '../hooks/useRoomSocket';
import { useRoomStore } from '../store/useRoomStore';
import { useFileSystem, FileSystemNode } from '../hooks/useFileSystem';

const FileTree = () => {
  const { files, activeFileId, setActiveFile, user, locks, updateFileContent, markFileDirty, saveFile } = useRoomStore();
  const { createFile, deleteFile, renameFile, setActiveFileRemote, lockFile, unlockFile } = useRoomSocket();
  const { isSupported, currentFolder, isLoading, openFolder, readFile, writeFile, deleteItem, createFile: createFsFile, createFolder, refreshFolder, closeFolder } = useFileSystem();

  const [name, setName] = useState('');
  const [language, setLanguage] = useState('typescript');
  const [isExpanded, setIsExpanded] = useState(true);
  const [expandedDirs, setExpandedDirs] = useState<Set<string>>(new Set());

  const handleCreate = () => {
    if (!name.trim()) return;
    createFile({ name, language });
    setName('');
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleCreate();
  };

  const toggleDirExpanded = (path: string) => {
    const newExpanded = new Set(expandedDirs);
    if (newExpanded.has(path)) {
      newExpanded.delete(path);
    } else {
      newExpanded.add(path);
    }
    setExpandedDirs(newExpanded);
  };

  /**
   * Handle opening a file from the file system
   */
  const handleOpenFsFile = async (node: FileSystemNode) => {
    if (node.kind !== 'file') return;

    try {
      const content = await readFile(node.handle as FileSystemFileHandle);
      const fileId = `fs-${node.name}-${Date.now()}`;

      // Add to room store
      const file = {
        id: fileId,
        name: node.name,
        language: getLanguageFromExtension(node.name),
        content,
        fsHandle: node.handle as FileSystemFileHandle,
        isDirty: false,
        savedContent: content,
      };

      // Update store directly
      useRoomStore.setState((state) => ({
        files: [...state.files, file],
        activeFileId: fileId,
      }));

      setActiveFileRemote(fileId);
      toast.success(`Opened: ${node.name}`);
    } catch (err: any) {
      toast.error(`Cannot open file: ${err.message}`);
    }
  };

  /**
   * Save file to file system
   */
  const handleSaveFsFile = async (fileId: string) => {
    const file = files.find((f) => f.id === fileId);
    if (!file || !file.fsHandle) return;

    try {
      await writeFile(file.fsHandle as FileSystemFileHandle, file.content);
      saveFile(fileId);
      toast.success(`Saved: ${file.name}`);
    } catch (err: any) {
      toast.error(`Cannot save file: ${err.message}`);
    }
  };

  /**
   * Handle delete from file system
   */
  const handleDeleteFsItem = async (parentHandle: FileSystemDirectoryHandle, name: string, isDir: boolean) => {
    if (!window.confirm(`Delete "${name}"?`)) return;

    try {
      await deleteItem(parentHandle, name, isDir);
      await refreshFolder();
      toast.success(`Deleted: ${name}`);
    } catch (err: any) {
      toast.error(`Cannot delete: ${err.message}`);
    }
  };

  const getFileIcon = (lang: string) => {
    const icons: Record<string, string> = {
      typescript: '▦',
      javascript: '◎',
      html: '⌖',
      css: '≡',
      python: '◈',
      cpp: '◊',
      java: '◈',
      go: '◉',
    };
    return icons[lang] || '◉';
  };

  const getLanguageFromExtension = (filename: string): string => {
    const ext = filename.split('.').pop()?.toLowerCase();
    const extMap: Record<string, string> = {
      ts: 'typescript',
      tsx: 'typescript',
      js: 'javascript',
      jsx: 'javascript',
      html: 'html',
      htm: 'html',
      css: 'css',
      py: 'python',
      cpp: 'cpp',
      cc: 'cpp',
      cxx: 'cpp',
      java: 'java',
      go: 'go',
    };
    return extMap[ext || ''] || 'typescript';
  };

  /**
   * Render file system tree node
   */
  const renderFsNode = (node: FileSystemNode, path: string = ''): JSX.Element => {
    const currentPath = `${path}/${node.name}`;
    const isDir = node.kind === 'directory';
    const isExpandedCurrent = expandedDirs.has(currentPath);

    return (
      <div key={currentPath}>
        <div className="flex items-center gap-1 px-2 py-1.5 rounded hover:bg-gray-100 cursor-pointer group">
          {isDir && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                toggleDirExpanded(currentPath);
              }}
              className="text-gray-400 hover:text-gray-600 text-xs flex-shrink-0 w-4 text-center"
            >
              {isExpandedCurrent ? '▼' : '▶'}
            </button>
          )}
          {!isDir && <span className="text-gray-400 text-xs flex-shrink-0 w-4 text-center">{getFileIcon(getLanguageFromExtension(node.name))}</span>}
          {isDir && <span className="text-gray-500 text-xs flex-shrink-0">📁</span>}

          <span
            onClick={() => {
              if (!isDir) handleOpenFsFile(node);
            }}
            className="text-xs flex-1 truncate text-gray-700 hover:text-gray-900"
          >
            {node.name}
          </span>

          {!isDir && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleDeleteFsItem(node.handle.parentHandle || currentFolder?.handle, node.name, false);
              }}
              className="text-gray-400 hover:text-red-600 text-xs opacity-0 group-hover:opacity-100 transition-opacity"
            >
              ✕
            </button>
          )}
        </div>

        {isDir && isExpandedCurrent && node.children && (
          <div className="ml-2 border-l border-gray-200">
            {node.children.map((child) => renderFsNode(child, currentPath))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="h-full bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden flex flex-col">
      {/* Browser Support Warning */}
      {!isSupported && (
        <div className="bg-yellow-50 border-b border-yellow-200 p-3">
          <div className="text-xs text-yellow-700">
            <div className="font-semibold mb-1">⚠️ Browser Limitation</div>
            <div>File System Access API not supported. Using demo mode only.</div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-gray-50">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="text-gray-400 hover:text-gray-600 transition-colors p-0.5"
          >
            {isExpanded ? '▼' : '▶'}
          </button>
          <span className="text-xs font-semibold text-gray-700 uppercase tracking-wide">Explorer</span>
          <span className="text-xs text-gray-400 ml-1">({files.length})</span>
        </div>
        <div className="flex items-center gap-1.5">
          {currentFolder && (
            <button
              onClick={() => closeFolder()}
              className="text-xs text-gray-500 hover:text-gray-700 px-2 py-1 rounded hover:bg-gray-100 transition-colors"
              title="Close folder"
            >
              ✕
            </button>
          )}
          {isSupported && (
            <button
              onClick={openFolder}
              disabled={isLoading}
              className="text-xs bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white px-2.5 py-1.5 rounded font-medium transition-colors duration-150 shadow-sm hover:shadow-md"
              title="Open a folder from your computer"
            >
              {isLoading ? '⟳' : '📁'}
            </button>
          )}
          {user?.role !== 'viewer' && (
            <button
              onClick={handleCreate}
              className="text-xs bg-blue-600 hover:bg-blue-700 text-white px-2.5 py-1.5 rounded font-medium transition-colors duration-150 shadow-sm hover:shadow-md flex items-center gap-1"
              aria-label="Add file"
              title="Create new file"
            >
              <span>+</span>
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      {isExpanded && (
        <div className="flex-1 overflow-y-auto flex flex-col">
          {/* File System Tree */}
          {currentFolder && (
            <div className="flex-1 border-b border-gray-100 p-2 space-y-0.5 bg-gradient-to-b from-green-50 to-transparent">
              <div className="text-xs font-semibold text-gray-700 px-2 py-1">📂 {currentFolder.name}</div>
              {currentFolder.children && currentFolder.children.map((node) => renderFsNode(node))}
              {currentFolder.children?.length === 0 && <div className="text-xs text-gray-400 px-2 py-2">Empty folder</div>}
            </div>
          )}

          {/* Room Files */}
          <div className="flex-1 space-y-0.5 p-2">
            {files.length === 0 && !currentFolder ? (
              <div className="flex flex-col items-center justify-center h-32 text-center p-4 text-gray-400">
                <div className="text-2xl mb-2">📁</div>
                <div className="text-xs font-medium">No files yet</div>
                <div className="text-xs text-gray-300 mt-1">{isSupported ? 'Open a folder or create one' : 'Create a new file'}</div>
              </div>
            ) : (
              files.map((file) => (
                <div
                  key={file.id}
                  className={`flex items-center justify-between px-3 py-2 rounded-md cursor-pointer group transition-all duration-150 ${
                    file.id === activeFileId
                      ? 'bg-blue-50 border border-blue-200 text-blue-900'
                      : 'text-gray-700 hover:bg-gray-50 border border-transparent hover:border-gray-150'
                  }`}
                  onClick={() => {
                    setActiveFile(file.id);
                    setActiveFileRemote(file.id);
                  }}
                >
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <span className="text-gray-400 text-xs flex-shrink-0">{getFileIcon(file.language)}</span>
                    <span className="text-sm font-medium truncate">{file.name}</span>
                    {file.isDirty && <span className="text-red-600 text-lg flex-shrink-0">•</span>}
                    <span
                      className={`text-xs px-1.5 py-0.5 rounded-full flex-shrink-0 ${
                        file.id === activeFileId ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600 group-hover:bg-gray-200'
                      }`}
                    >
                      {file.language}
                    </span>
                  </div>

                  {/* Action Buttons */}
                  {user?.role !== 'viewer' && (
                    <div className="flex items-center gap-0.5 ml-2 opacity-0 group-hover:opacity-100 transition-opacity duration-150 flex-shrink-0">
                      {file.fsHandle && file.isDirty && (
                        <button
                          className="text-gray-400 hover:text-green-600 hover:bg-green-50 p-1 rounded transition-colors duration-150"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSaveFsFile(file.id);
                          }}
                          title="Save to file system"
                        >
                          💾
                        </button>
                      )}
                      {user?.role === 'owner' && (
                        <button
                          className={`p-1 rounded transition-colors duration-150 ${
                            locks && locks[file.id] ? 'text-yellow-600 hover:bg-yellow-50' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'
                          }`}
                          onClick={(e) => {
                            e.stopPropagation();
                            const isLocked = locks && locks[file.id];
                            if (isLocked) unlockFile(file.id);
                            else lockFile(file.id);
                          }}
                          aria-label="Toggle lock"
                          title={locks && locks[file.id] ? 'Unlock file' : 'Lock file'}
                        >
                          {locks && locks[file.id] ? '🔒' : '🔓'}
                        </button>
                      )}
                      <button
                        className="text-gray-400 hover:text-blue-600 hover:bg-blue-50 p-1 rounded transition-colors duration-150"
                        onClick={(e) => {
                          e.stopPropagation();
                          const newName = prompt('Rename file:', file.name)?.trim();
                          if (newName && newName !== file.name) renameFile(file.id, newName);
                        }}
                        aria-label="Rename file"
                        title="Rename file"
                      >
                        ✎
                      </button>
                      <button
                        className="text-gray-400 hover:text-red-600 hover:bg-red-50 p-1 rounded transition-colors duration-150"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (window.confirm(`Delete "${file.name}"?`)) {
                            deleteFile(file.id);
                          }
                        }}
                        title="Delete file"
                      >
                        ✕
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Create File Form - hidden for viewers */}
          {user?.role !== 'viewer' && (
            <div className="border-t border-gray-100 p-3 space-y-2 bg-gray-50">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="File name..."
                className="w-full text-xs px-2.5 py-1.5 bg-white border border-gray-200 rounded placeholder-gray-400 text-gray-900 focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-300 transition-colors"
              />
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full text-xs px-2.5 py-1.5 bg-white border border-gray-200 rounded text-gray-900 focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-300 transition-colors"
              >
                {languages.map((lang) => (
                  <option key={lang.id} value={lang.id}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default FileTree;
