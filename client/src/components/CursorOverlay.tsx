import { useRoomStore } from '../store/useRoomStore';

interface CursorIndicator {
  userId: string;
  lineNumber: number;
  column: number;
  color: string;
  userName: string;
}

interface Props {
  editorWidth: number;
  editorHeight: number;
  lineHeight: number;
  charWidth: number;
}

const CursorOverlay = ({ editorWidth, editorHeight, lineHeight, charWidth }: Props) => {
  const { cursors, presence, user } = useRoomStore();

  // Convert cursor positions to screen coordinates
  const cursorIndicators: CursorIndicator[] = Object.entries(cursors)
    .filter(([userId]) => userId !== user?.id) // Don't show own cursor
    .map(([userId, { lineNumber, column, color }]) => {
      const presenceUser = presence.find((p) => p.id === userId);
      return {
        userId,
        lineNumber,
        column,
        color,
        userName: presenceUser?.name || 'Unknown',
      };
    });

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      {cursorIndicators.map((cursor) => {
        // Estimate position (simplified - Monaco editor coordinates would be more precise)
        const top = (cursor.lineNumber - 1) * lineHeight;
        const left = cursor.column * charWidth;

        // Skip if cursor is outside visible area
        if (top < 0 || top > editorHeight || left < 0 || left > editorWidth) {
          return null;
        }

        return (
          <div key={cursor.userId} className="relative" style={{ top: `${top}px`, left: `${left}px` }}>
            {/* Cursor line */}
            <div
              className="absolute w-0.5 z-10"
              style={{
                height: `${lineHeight}px`,
                backgroundColor: cursor.color,
                boxShadow: `0 0 2px ${cursor.color}`,
              }}
            />
            {/* Label */}
            <div
              className="absolute top-0 left-full ml-1 px-2 py-0.5 rounded text-xs whitespace-nowrap font-semibold z-20 pointer-events-auto"
              style={{
                backgroundColor: cursor.color,
                color: '#fff',
              }}
            >
              {cursor.userName}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default CursorOverlay;
