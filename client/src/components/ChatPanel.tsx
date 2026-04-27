import { FormEvent, useCallback, useMemo, useRef, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useRoomStore } from '../store/useRoomStore';
import { useRoomSocket } from '../hooks/useRoomSocket';
import type { ChatMessage } from '../store/useRoomStore';

const ChatPanel = () => {
  const { messages, typingUsers, presence } = useRoomStore();
  const { sendChat } = useRoomSocket();
  const inputRef = useRef<HTMLInputElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const isFocusedRef = useRef(true);
  const prevMessagesLengthRef = useRef(messages.length);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const value = inputRef.current?.value?.trim();
    if (!value) return;
    sendChat(value);
    inputRef.current!.value = '';
    inputRef.current?.focus();
  };

  const sortedMessages = useMemo(() => [...messages].sort((a, b) => a.timestamp - b.timestamp), [messages]);

  const copyMessage = useCallback((msg: ChatMessage) => {
    navigator.clipboard.writeText(msg.message).then(
      () => toast.success('Copied to clipboard'),
      () => toast.error('Could not copy')
    );
  }, []);

  useEffect(() => {
    if (!isFocusedRef.current && messages.length > prevMessagesLengthRef.current) {
      setUnreadCount((c) => c + messages.length - prevMessagesLengthRef.current);
    }
    prevMessagesLengthRef.current = messages.length;
  }, [messages.length]);

  const handlePanelFocus = useCallback(() => {
    isFocusedRef.current = true;
    setUnreadCount(0);
  }, []);

  const handlePanelBlur = useCallback(() => {
    isFocusedRef.current = false;
  }, []);

  useEffect(() => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
  }, [sortedMessages]);

  return (
    <div className="h-full bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden flex flex-col hover:shadow-md transition-shadow duration-200">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-gray-50">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="text-gray-400 hover:text-gray-600 transition-colors p-0.5"
          >
            {isCollapsed ? '▶' : '▼'}
          </button>
          <span className="text-xs font-semibold text-gray-700 uppercase tracking-wide">Chat</span>
          <span className="text-xs text-gray-400 ml-1">({sortedMessages.length})</span>
          {unreadCount > 0 && (
            <span className="bg-red-500 text-white text-xs font-bold min-w-[18px] h-[18px] rounded-full flex items-center justify-center px-1">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </div>
      </div>

      {!isCollapsed && (
        <>
          {/* Messages Area */}
          <div
            ref={messagesContainerRef}
            tabIndex={0}
            className="flex-1 overflow-y-auto space-y-3 p-4 bg-white outline-none"
            onFocus={handlePanelFocus}
            onBlur={handlePanelBlur}
          >
            {sortedMessages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-gray-400 text-center">
                <div className="text-2xl mb-2">💬</div>
                <div className="text-xs font-medium">No messages yet</div>
                <div className="text-xs text-gray-300 mt-1">Start a conversation!</div>
              </div>
            ) : (
              sortedMessages.map((msg) => (
                <div key={msg.id} className={`flex flex-col ${msg.system ? 'items-center' : 'items-start'}`}>
                  {!msg.system && (
                    <div className="flex items-baseline gap-2 mb-1">
                      <span className="text-xs font-semibold text-gray-900">{msg.sender}</span>
                      <span className="text-xs text-gray-400">
                        {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  )}
                  <div
                    className={
                      msg.system
                        ? 'text-center text-gray-500 text-xs italic px-3 py-1 bg-gray-50 rounded-full max-w-xs'
                        : 'max-w-xs text-sm px-3 py-2 rounded-lg bg-blue-50 text-gray-800 border border-blue-150 shadow-sm inline-flex items-start gap-2 group'
                    }
                  >
                    <span className={msg.system ? '' : 'flex-1 break-words'}>{msg.message}</span>
                    {!msg.system && (
                      <button
                        type="button"
                        onClick={() => copyMessage(msg)}
                        className="flex-shrink-0 opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-blue-100 text-gray-500 hover:text-gray-700 transition-opacity"
                        title="Copy message"
                        aria-label="Copy message"
                      >
                        📋
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Typing Indicator */}
          {typingUsers && typingUsers.size > 0 && (
            <div className="px-4 py-2 border-t border-gray-100 bg-gray-50 text-xs text-gray-500">
              <span className="italic">
                {Array.from(typingUsers)
                  .map((id) => presence.find((u) => u.id === id)?.name || 'Someone')
                  .join(', ')}{' '}
                typing...
              </span>
            </div>
          )}

          {/* Input Area */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-gray-100 bg-gray-50 p-3 space-y-2 flex-shrink-0"
          >
            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                type="text"
                className="flex-1 bg-white border border-gray-200 rounded-lg px-3.5 py-2.5 text-sm text-gray-900 placeholder-gray-400 transition-colors duration-200 focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-300 shadow-sm"
                placeholder="Type a message..."
                autoComplete="off"
              />
              <button
                type="submit"
                className="bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 shadow-sm hover:shadow-md flex items-center gap-1 flex-shrink-0"
              >
                <span>Send</span>
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
};

export default ChatPanel;
