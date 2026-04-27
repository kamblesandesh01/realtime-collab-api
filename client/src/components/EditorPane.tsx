import { useEffect, useState } from 'react';
import { useRoomStore } from '../store/useRoomStore';
import { useRoomSocket } from '../hooks/useRoomSocket';
import TabBasedEditor from './TabBasedEditor';
import CursorOverlay from './CursorOverlay';

interface Props {
  onContentChange: (fileId: string, content: string) => void;
  onCursorChange: (payload: { lineNumber: number; column: number }) => void;
}

type TabType = 'html' | 'css' | 'javascript' | 'typescript';

interface TabState {
  html: string;
  css: string;
  javascript: string;
  typescript: string;
}

const EditorPane = ({ onContentChange, onCursorChange }: Props) => {
  const { files, activeFileId, updateFileContent, setActiveFile, user, locks, markFileDirty } = useRoomStore();
  const { setActiveFileRemote, setTyping } = useRoomSocket();
  const activeFile = files.find((f) => f.id === activeFileId) ?? files[0];

  // Parse file content into tab states if it's an HTML/CSS/JS project file
  const [tabContent, setTabContent] = useState<Record<string, TabState>>({});

  // Initialize tab content from files
  useEffect(() => {
    const content: Record<string, TabState> = {};
    files.forEach((file) => {
      if (!content[file.id]) {
        content[file.id] = {
          html: '',
          css: '',
          javascript: '',
          typescript: '',
        };
      }

      // Parse file content based on language and store in appropriate tab
      if (file.language === 'html') {
        content[file.id].html = file.content;
      } else if (file.language === 'css') {
        content[file.id].css = file.content;
      } else if (file.language === 'javascript') {
        content[file.id].javascript = file.content;
      } else if (file.language === 'typescript') {
        content[file.id].typescript = file.content;
      }
    });
    setTabContent(content);
  }, [files]);

  const handleTabContentChange = (tabType: TabType, content: string) => {
    if (!activeFile) return;

    // Update local state
    setTabContent((prev) => ({
      ...prev,
      [activeFile.id]: {
        ...prev[activeFile.id],
        [tabType]: content,
      },
    }));

    // Persist edits for the active file regardless of currently selected code tab.
    // Earlier this only saved when tabType matched file.language, causing data loss.
    const existingFile = files.find((f) => f.id === activeFile.id);
    if (existingFile) {
      updateFileContent(activeFile.id, content);
      markFileDirty(activeFile.id, true);
      onContentChange(activeFile.id, content);
    }
  };

  const isReadOnly =
    user?.role === 'viewer' || !!(activeFile && locks && locks[activeFile.id] && locks[activeFile.id] !== user?.id);

  const currentTabContent = tabContent[activeFile?.id] || {
    html: '',
    css: '',
    javascript: '',
    typescript: '',
  };

  const getLanguageColor = (lang: string) => {
    const colors: Record<string, string> = {
      typescript: 'bg-blue-100 text-blue-800',
      javascript: 'bg-yellow-100 text-yellow-800',
      html: 'bg-orange-100 text-orange-800',
      css: 'bg-purple-100 text-purple-800',
      python: 'bg-green-100 text-green-800',
      cpp: 'bg-red-100 text-red-800',
      java: 'bg-indigo-100 text-indigo-800',
    };
    return colors[lang] || 'bg-gray-100 text-gray-800';
  };

  return (
    <div className="h-full bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden flex flex-col relative hover:shadow-md transition-shadow duration-200">
      {/* Editor Header */}
      <div className="bg-gradient-to-r from-gray-50 to-gray-50 border-b border-gray-100">
        {/* Main Header */}
        <div className="px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            {activeFile ? (
              <>
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-gray-600 text-lg flex-shrink-0">📄</span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-gray-900 truncate">{activeFile.name}</div>
                    <div className="text-xs text-gray-500">{activeFile.language}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${getLanguageColor(activeFile.language)}`}>
                    {activeFile.language.toUpperCase()}
                  </span>
                  {user?.role === 'viewer' && (
                    <span className="text-xs px-2.5 py-1 rounded-full font-medium bg-gray-100 text-gray-600 flex items-center gap-1">
                      View only
                    </span>
                  )}
                  {user?.role !== 'viewer' && isReadOnly && (
                    <span className="text-xs px-2.5 py-1 rounded-full font-medium bg-yellow-50 text-yellow-700 flex items-center gap-1">
                      🔒 Locked
                    </span>
                  )}
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2 h-8">
                <span className="text-gray-400 text-sm">No file selected</span>
              </div>
            )}
          </div>
        </div>

        {/* File Tabs */}
        {files.length > 0 && (
          <div className="px-2 pb-0 flex items-center gap-1 overflow-x-auto border-t border-gray-100">
            {files.map((file) => (
              <button
                key={file.id}
                onClick={() => {
                  setActiveFile(file.id);
                  setActiveFileRemote(file.id);
                }}
                className={`px-3 py-2 rounded-t-md text-xs font-medium whitespace-nowrap transition-all duration-150 border-b-2 ${
                  file.id === activeFile?.id
                    ? 'bg-white text-blue-600 border-b-blue-600 shadow-sm'
                    : 'text-gray-600 border-b-transparent hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                {file.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Editor Content */}
      {files.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-gray-400">
          <div className="text-center">
            <div className="text-3xl mb-3">📝</div>
            <div className="text-sm font-medium">No files yet</div>
            <div className="text-xs text-gray-300 mt-2">Create a file in the explorer to start editing</div>
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-hidden p-4">
          <TabBasedEditor
            onContentChange={handleTabContentChange}
            onCursorChange={onCursorChange}
            readOnly={isReadOnly}
            initialContent={currentTabContent}
            contentKey={activeFile?.id}
          />
        </div>
      )}

      {/* Cursor Overlay - kept for collaborative features */}
      <CursorOverlay editorWidth={0} editorHeight={0} lineHeight={20} charWidth={8.4} />
    </div>
  );
};

export default EditorPane;
