import { useEffect, useRef, useState, useCallback } from 'react';
import { transpileTypeScript, validateTypeScript } from '../lib/typescript-transpiler';

interface PreviewPanelProps {
  html: string;
  css: string;
  javascript: string;
  typescript?: string;
}

interface ConsoleMessage {
  type: 'log' | 'error' | 'warn' | 'info';
  message: string;
  timestamp: number;
}

const PreviewPanel = ({ html, css, javascript, typescript = '' }: PreviewPanelProps) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [consoleLogs, setConsoleLogs] = useState<ConsoleMessage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [transpileError, setTranspileError] = useState<string | null>(null);

  /**
   * Transpile TypeScript to JavaScript
   */
  const getExecutableJavaScript = useCallback(async (): Promise<string> => {
    let finalCode = javascript;

    // If TypeScript code is provided, transpile it and combine with JavaScript
    if (typescript.trim()) {
      // Validate TypeScript syntax
      const validationError = validateTypeScript(typescript);
      if (validationError) {
        setTranspileError(`TypeScript Syntax Error: ${validationError}`);
        return finalCode;
      }

      // Transpile TypeScript to JavaScript
      const result = await transpileTypeScript(typescript);
      if (!result.success) {
        setTranspileError(result.error || 'TypeScript transpilation failed');
        return finalCode;
      }

      setTranspileError(null);

      // Combine TypeScript (transpiled) and JavaScript code
      finalCode = result.code + '\n' + javascript;
    }

    return finalCode;
  }, [javascript, typescript]);

  useEffect(() => {
    if (!iframeRef.current) return;

    const iframe = iframeRef.current;
    const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
    const iframeWindow = iframe.contentWindow;

    if (!iframeDoc || !iframeWindow) return;

    const renderPreview = async () => {
      try {
        // Clear previous logs and errors
        setConsoleLogs([]);
        setError(null);

        // Get executable JavaScript (transpiled from TypeScript if needed)
        const executableJS = await getExecutableJavaScript();

        // Setup console interception in the iframe
        const setupConsoleCapture = () => {
          const logs: ConsoleMessage[] = [];

          const createLogFunction = (type: 'log' | 'error' | 'warn' | 'info') => {
            return (...args: any[]) => {
              const message = args
                .map((arg) => {
                  if (typeof arg === 'object') {
                    try {
                      return JSON.stringify(arg);
                    } catch {
                      return String(arg);
                    }
                  }
                  return String(arg);
                })
                .join(' ');

              logs.push({
                type,
                message,
                timestamp: Date.now(),
              });

              // Keep only last 50 messages
              if (logs.length > 50) {
                logs.shift();
              }

              // Update parent component
              setConsoleLogs([...logs]);
            };
          };

          (iframeWindow as any).console = {
            log: createLogFunction('log'),
            error: createLogFunction('error'),
            warn: createLogFunction('warn'),
            info: createLogFunction('info'),
            // Stub other console methods
            debug: createLogFunction('log'),
            trace: () => {},
            clear: () => {
              logs.length = 0;
              setConsoleLogs([]);
            },
            count: () => {},
            countReset: () => {},
            group: () => {},
            groupEnd: () => {},
            groupCollapsed: () => {},
            table: () => {},
            time: () => {},
            timeEnd: () => {},
            timeLog: () => {},
            assert: () => {},
            dir: () => {},
            dirxml: () => {},
            profile: () => {},
            profileEnd: () => {},
          } as any;

          // Capture global errors
          iframeWindow.addEventListener('error', (event: ErrorEvent) => {
            const errorMessage = `${event.filename}:${event.lineno} - ${event.message}`;
            logs.push({
              type: 'error',
              message: errorMessage,
              timestamp: Date.now(),
            });
            setConsoleLogs([...logs]);
          });

          // Capture unhandled promise rejections
          iframeWindow.addEventListener('unhandledrejection', (event: PromiseRejectionEvent) => {
            const message = event.reason?.message || String(event.reason);
            logs.push({
              type: 'error',
              message: `Unhandled Promise Rejection: ${message}`,
              timestamp: Date.now(),
            });
            setConsoleLogs([...logs]);
          });
        };

        // Create the complete HTML document with console capture setup
        const htmlContent = `
          <!DOCTYPE html>
          <html lang="en">
          <head>
            <meta charset="UTF-8" />
            <meta name="viewport" content="width=device-width, initial-scale=1.0" />
            <title>Preview</title>
            <style>
              * {
                margin: 0;
                padding: 0;
                box-sizing: border-box;
              }
              body {
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
                line-height: 1.5;
              }
              ${css}
            </style>
          </head>
          <body>
            ${html}
            <script>
              ${`(${setupConsoleCapture.toString()})()`}
              ${executableJS}
            </script>
          </body>
          </html>
        `;

        iframeDoc.open();
        iframeDoc.write(htmlContent);
        iframeDoc.close();
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        setError(errorMsg);
        console.error('Preview render error:', err);
      }
    };

    renderPreview();
  }, [html, css, javascript, typescript, getExecutableJavaScript]);

  const getConsoleColor = (type: ConsoleMessage['type']) => {
    switch (type) {
      case 'error':
        return 'text-red-600 bg-red-50';
      case 'warn':
        return 'text-yellow-600 bg-yellow-50';
      case 'info':
        return 'text-blue-600 bg-blue-50';
      case 'log':
      default:
        return 'text-gray-700 bg-gray-50';
    }
  };

  const getConsoleIcon = (type: ConsoleMessage['type']) => {
    switch (type) {
      case 'error':
        return '❌';
      case 'warn':
        return '⚠️';
      case 'info':
        return 'ℹ️';
      case 'log':
      default:
        return '📝';
    }
  };

  return (
    <div className="h-full bg-white rounded-lg border border-gray-200 overflow-hidden flex flex-col">
      <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
        <div className="text-sm font-semibold text-gray-900">Preview</div>
        <div className="text-xs text-gray-500 mt-1">
          Sandboxed iframe with HTML, CSS, and JavaScript
        </div>
      </div>

      {/* Preview Area */}
      <div className="relative flex-1 overflow-hidden border-b border-gray-200">
        {error || transpileError ? (
          <div className="w-full h-full flex items-center justify-center bg-red-50 p-4">
            <div className="text-center max-w-md">
              <div className="text-red-600 font-semibold mb-2">
                {transpileError ? 'TypeScript Error' : 'Preview Error'}
              </div>
              <div className="text-sm text-red-500 font-mono break-words">
                {transpileError || error}
              </div>
            </div>
          </div>
        ) : (
          <iframe
            ref={iframeRef}
            className="w-full h-full border-none"
            sandbox="allow-scripts allow-same-origin"
            title="Code Preview - Sandboxed Execution"
            srcDoc="<!DOCTYPE html><html><body style='display:flex;align-items:center;justify-content:center;height:100%;font-family:sans-serif;color:#999;'>Loading preview...</body></html>"
          />
        )}
      </div>

      {/* Console Output */}
      {consoleLogs.length > 0 && (
        <div className="border-t border-gray-200 bg-gray-50 max-h-[30%] overflow-y-auto">
          <div className="px-3 py-2 text-xs font-semibold text-gray-700 sticky top-0 bg-gray-100 border-b border-gray-200">
            Console Output ({consoleLogs.length})
          </div>
          <div className="space-y-1 p-2">
            {consoleLogs.map((log, idx) => (
              <div
                key={idx}
                className={`px-2 py-1 rounded text-xs font-mono break-words ${getConsoleColor(log.type)}`}
              >
                <span className="mr-2">{getConsoleIcon(log.type)}</span>
                <span>{log.message}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default PreviewPanel;
