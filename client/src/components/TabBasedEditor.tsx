import Editor, { OnChange, OnMount } from '@monaco-editor/react';
import { useState, useRef, useEffect } from 'react';
import type { editor } from 'monaco-editor';
import { useThemeStore } from '../store/useThemeStore';
import PreviewPanel from './PreviewPanel';

type TabType = 'html' | 'css' | 'javascript' | 'typescript';

interface TabState {
  html: string;
  css: string;
  javascript: string;
  typescript: string;
}

interface TabBasedEditorProps {
  onContentChange?: (tabType: TabType, content: string) => void;
  onCursorChange?: (payload: { lineNumber: number; column: number }) => void;
  readOnly?: boolean;
  initialContent?: Partial<TabState>;
  contentKey?: string;
}

const TabBasedEditor = ({
  onContentChange,
  onCursorChange,
  readOnly = false,
  initialContent = {},
  contentKey,
}: TabBasedEditorProps) => {
  const theme = useThemeStore((s) => s.theme);
  const [activeTab, setActiveTab] = useState<TabType>('html');
  const [tabContent, setTabContent] = useState<TabState>({
    html: initialContent.html || '',
    css: initialContent.css || '',
    javascript: initialContent.javascript || '',
    typescript: initialContent.typescript || '',
  });

  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);

  const tabs: Array<{ id: TabType; label: string; language: string }> = [
    { id: 'html', label: 'HTML', language: 'html' },
    { id: 'css', label: 'CSS', language: 'css' },
    { id: 'javascript', label: 'JavaScript', language: 'javascript' },
    { id: 'typescript', label: 'TypeScript', language: 'typescript' },
  ];

  const currentTab = tabs.find((t) => t.id === activeTab)!;

  const handleMount: OnMount = (editor) => {
    editorRef.current = editor;
    editor.onDidChangeCursorPosition((event) => {
      onCursorChange?.({
        lineNumber: event.position.lineNumber,
        column: event.position.column,
      });
    });
  };

  const handleChange: OnChange = (value) => {
    const content = value ?? '';
    setTabContent((prev) => ({
      ...prev,
      [activeTab]: content,
    }));
    onContentChange?.(activeTab, content);
  };

  // Sync editor state when selected file/content source changes.
  // Without this, switching files can keep showing previous file content.
  useEffect(() => {
    setTabContent({
      html: initialContent.html || '',
      css: initialContent.css || '',
      javascript: initialContent.javascript || '',
      typescript: initialContent.typescript || '',
    });
  }, [contentKey, initialContent.html, initialContent.css, initialContent.javascript, initialContent.typescript]);

  // Handle tab switching - preserve editor state
  useEffect(() => {
    if (editorRef.current) {
      editorRef.current.setValue(tabContent[activeTab]);
    }
  }, [activeTab, tabContent]);

  return (
    <div className="h-full flex flex-col gap-4">
      {/* Tab Navigation */}
      <div className="flex gap-1 border-b border-gray-200">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2.5 font-medium text-sm rounded-t-md transition-all duration-150 border-b-2 ${
              activeTab === tab.id
                ? 'bg-white text-blue-600 border-b-blue-600 shadow-sm'
                : 'text-gray-600 border-b-transparent hover:text-gray-900 hover:bg-gray-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Editor and Preview Container */}
      <div className="grid grid-cols-2 gap-4 flex-1 min-h-0">
        {/* Editor */}
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden flex flex-col hover:shadow-md transition-shadow duration-200">
          <div className="px-4 py-3 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-gray-900">Code</span>
              <span className="text-xs px-2.5 py-1 rounded-full bg-blue-100 text-blue-700 font-medium">
                {currentTab.language}
              </span>
            </div>
          </div>
          <div className="flex-1 overflow-hidden">
            <Editor
              height="100%"
              language={currentTab.language}
              theme={theme}
              value={tabContent[activeTab]}
              onMount={handleMount}
              onChange={handleChange}
              options={{
                minimap: { enabled: false },
                smoothScrolling: true,
                fontSize: 14,
                wordWrap: 'on',
                readOnly: readOnly,
                padding: { top: 8, bottom: 8 },
              }}
            />
          </div>
        </div>

        {/* Preview Panel */}
        <PreviewPanel
          html={tabContent.html}
          css={tabContent.css}
          javascript={tabContent.javascript}
          typescript={tabContent.typescript}
        />
      </div>
    </div>
  );
};

export default TabBasedEditor;
