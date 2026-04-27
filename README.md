# Real-Time Collaboration Platform

Full-stack collaboration workspace for developers with live code editing, chat, presence, WebRTC video/screen sharing, and version history.

## Tech Stack
- Frontend: React (Vite), TypeScript, Tailwind CSS, Monaco Editor, WebRTC
- Backend: Node.js, Express, Socket.io
- Database: MongoDB (rooms, files, versions)
- Real-time: Socket.io with optional Redis adapter for horizontal scaling
- Media: WebRTC peer connections with Socket.io signaling

## Features

### Core Real-Time Features
- **Live Code Editor**: Multi-user Monaco editor with cursor synchronization, typing indicators, and debounced updates
- **Tab-Based Web Editor**: Four dedicated tabs for HTML, CSS, JavaScript, and TypeScript with live preview
- **Sandboxed Preview**: Real-time preview using iframe with `srcDoc` attribute, combining HTML/CSS/JS into a single document
- **Room Management**: Create/join rooms with unique IDs, isolated state per room, auto-cleanup
- **Live Chat**: Real-time text chat per room with system messages and timestamps
- **User Presence**: Active user list with roles (owner/editor/viewer), online indicators, colored avatars
- **File Management**: Multi-file support with create/rename/delete, language selection, file tree navigation

### Advanced Features
- **Version History**: Auto-snapshots every 30s, view/restore previous versions via UI modal
- **WebRTC Video/Audio**: Peer-to-peer video calls with camera/mic toggle, stream preview
- **Screen Sharing**: Share screen with other participants using WebRTC
- **Authentication**: Guest login with session cookies (Google OAuth-ready structure)
- **Role-Based Access**: Owner/editor/viewer roles with permission enforcement hooks
- **Horizontal Scaling**: Optional Redis adapter for Socket.io across multiple server instances
- **Console Output**: Capture and display console.log, errors, and warnings from preview iframe

### Technical Highlights
- Conflict prevention with self-event filtering on socket updates
- Modular backend with services/controllers/routes pattern
- Event-driven Socket.io architecture for all real-time features
- Clean React components with Zustand state management
- Monaco editor with language support and cursor tracking
- Docker Compose setup with API, client, and MongoDB services
- Secure sandbox iframe for HTML/CSS/JavaScript execution

## Getting Started

### Prerequisites
- Node.js 20+
- MongoDB (local or Docker)
- Optional: Redis for multi-instance scaling

### Install
```sh
# Client
npm install --prefix client

# Server
npm install --prefix server
```

### Environment
Copy `.env.example` to `.env` at root or per package:
- `client/.env` for `VITE_SOCKET_URL`
- `server/.env` for `PORT`, `CLIENT_ORIGIN`, `MONGO_URI`, `REDIS_URL` (optional)

Example:
```sh
# server/.env
PORT=4000
CLIENT_ORIGIN=http://localhost:5173
MONGO_URI=mongodb://localhost:27017/realtime-collab
# REDIS_URL=redis://localhost:6379  # Uncomment for Redis adapter
```

### Run (local dev)
```sh
# Start server
cd server && npm run dev

# In another terminal, start client
cd client && npm run dev
```
- Client: http://localhost:5173
- API/Socket: http://localhost:4000

### Docker Compose
```sh
docker-compose up --build
```
Services: `api` (Express/Socket.io), `client` (Vite dev), `mongo`.

## Architecture

### Chat System & Real-Time Messaging
The chat system uses Socket.IO for real-time message delivery with proper listener management and prevents duplicate messages:

**Message Types**:
- **User Messages**: Regular chat messages from users with sender name, timestamp, and content
- **System Messages**: Join/leave/disconnect notifications styled differently and centered
- Messages stored in Zustand state with functional updates to prevent stale state bugs
- Auto-scroll to latest message when new messages arrive

**Socket.IO Listener Management** ([client/src/hooks/useRoomSocket.ts](client/src/hooks/useRoomSocket.ts)):
- All listeners registered in useEffect with proper cleanup using `socket.off()`
- Prevents duplicate listener registration across component re-renders
- Named handler functions for proper cleanup (critical for preventing duplicate messages)
- Room join emitted only once on component mount (not on re-renders)
- Handler functions use closure to access current state without stale state issues

**Backend Broadcasting** ([server/src/index.ts](server/src/index.ts)):
- Join notifications: `socket.to(roomId).emit()` broadcasts only to OTHER users (not sender)
- Leave notifications: `io.to(roomId).emit()` broadcasts to all remaining users
- Disconnect notifications: Similar to leave, includes user name for context
- All messages properly scoped to room using Socket.IO rooms feature
- Prevents self-duplicate messages by using `socket.to()` for notifications

**Chat Features**:
- Real-time message delivery with console logging for debugging
- System messages for user join/leave/disconnect events
- Toast notifications when users join or leave (separate from chat messages)
- Typing indicators showing who is currently typing
- Message history maintained per room
- Auto-scroll ensures users always see latest messages

**Chat Message Flow**:
```
User sends message in ChatPanel
    ↓
sendChat() called with message text
    ↓
ChatMessage created with id, sender, message, timestamp
    ↓
Two simultaneous operations:
  1. emit('chat:message', { roomId, message }) to server
  2. addMessage() to local store (optimistic update)
    ↓
Server receives on all sockets in room
    ↓
Backend broadcasts chat:message to all users in room
    ↓
Client receives via socket.on('chat:message')
    ↓
Local store addMessage called
    ↓
ChatPanel re-renders with sorted messages
    ↓
Auto-scroll activates
```

### Tab-Based Web Editor & Sandbox Preview
The editor features a modern tab interface for HTML, CSS, JavaScript, and TypeScript with a live preview panel:

**Editor Tabs** ([client/src/components/TabBasedEditor.tsx](client/src/components/TabBasedEditor.tsx)):
- Separate tabs for HTML, CSS, JavaScript, and TypeScript
- Each tab maintains independent code state
- Tab switching preserves editor content
- Monaco editor with syntax highlighting and line numbers

**Sandboxed Preview** ([client/src/components/PreviewPanel.tsx](client/src/components/PreviewPanel.tsx)):
- Uses iframe with `sandbox="allow-scripts allow-same-origin"` attribute for security
- Combines HTML, CSS, JavaScript, and TypeScript into a single HTML document
- **Live Preview**: Automatically updates in real-time as any code changes
- **TypeScript Support**: Browser-based TypeScript to JavaScript transpilation
- **Document Structure**:
  ```html
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <style>
      /* CSS injected here */
    </style>
  </head>
  <body>
    <!-- HTML injected here -->
    <script>
      /* TypeScript transpiled to JS + JavaScript injected here */
    </script>
  </body>
  </html>
  ```

**TypeScript Transpilation** ([client/src/lib/typescript-transpiler.ts](client/src/lib/typescript-transpiler.ts)):
- In-browser TypeScript to JavaScript conversion with two strategies:
  1. **Primary**: Uses esbuild-wasm if available for production-grade transpilation
  2. **Fallback**: Built-in regex-based transpiler that handles:
     - Type annotation removal from function parameters and variables
     - Interface and type declaration removal
     - Generic type parameter removal from classes and functions
     - `as` type assertions removal
     - Import/export statement conversion
- Combines transpiled TypeScript output with JavaScript code
- Validates TypeScript syntax before transpilation (bracket/brace/parenthesis matching)
- Provides detailed error messages for syntax and transpilation failures

**Live Preview Updates**:
- Preview automatically refreshes on any code change
- Changes in HTML tab update DOM immediately
- Changes in CSS tab update styles instantly
- Changes in JavaScript tab re-execute all code
- Changes in TypeScript tab are transpiled and re-executed
- Full isolation prevents code from affecting parent page
- Console output updates in real-time (up to 50 recent messages)

**Security Features**:
- Iframe sandbox prevents access to parent DOM
- `allow-scripts` enables JavaScript execution only
- `allow-same-origin` allows iframe to access localStorage/sessionStorage if needed
- Console interception captures `console.log`, `console.error`, `console.warn` with automatic formatting
- Global error handlers catch runtime errors and unhandled promise rejections
- Separate error display for TypeScript transpilation errors

**Console Output**:
- Real-time console capture shows up to 50 recent messages
- Color-coded output by type (log, error, warn, info)
- Icons for quick visual identification
- Useful for debugging JavaScript and TypeScript execution in the preview

**Supported Languages**:
- HTML: Full DOM and Web APIs support
- CSS: All modern CSS features (Grid, Flexbox, Animations, etc.)
- JavaScript: ES6+ with DOM manipulation, event handling, and Web APIs
- TypeScript: Full type support with browser-based transpilation to JavaScript

**Example TypeScript Usage**:

TypeScript Tab:
```typescript
interface User {
  name: string;
  age: number;
}

class UserManager {
  private users: User[] = [];

  addUser(user: User): void {
    this.users.push(user);
    console.log(`Added user: ${user.name}`);
  }

  getUsers(): User[] {
    return this.users;
  }
}

const manager = new UserManager();
manager.addUser({ name: 'Alice', age: 30 });
manager.addUser({ name: 'Bob', age: 25 });
console.log('Total users:', manager.getUsers().length);
```

HTML Tab:
```html
<h1>User Manager Demo</h1>
<div id="output">Check console for output</div>
```

CSS Tab:
```css
body {
  font-family: Arial, sans-serif;
  padding: 20px;
}

h1 {
  color: #333;
  margin-bottom: 20px;
}

#output {
  padding: 10px;
  background: #f0f0f0;
  border-radius: 4px;
}
```

The preview panel automatically:
1. Combines TypeScript (transpiled), HTML, CSS, and JavaScript into a single document
2. Transpiles TypeScript to JavaScript on the fly
3. Injects CSS into a `<style>` tag in the head
4. Injects HTML into the body
5. Injects JavaScript and transpiled TypeScript into a `<script>` tag
6. Renders in an isolated iframe with live console output capture
7. Updates preview on every code change across all tabs

### Editor Sync Logic
- Client updates are debounced (200ms) per file to reduce event spam.
- Server re-broadcasts updates to all except the sender (`socket.to(room)`), preventing self-loops.
- Each user’s active file is broadcast via `file:active` and can be used to show per-user focus.
- File locking prevents writes from other users; UI enforces read-only when locked by someone else.

### Conflict Handling
- Primary strategy: last-writer wins with fast propagation and UX hints (locks, active-file indicators).
- Optional: enable owner locks on files during critical edits to avoid conflicts.
- Version history allows quick rollback; manual save lets users checkpoint before risky changes.

### Backend Socket Events
- **Room**: `room:join`, `room:leave`, `room:users`
- **Editor**: `editor:update` (debounced client), `cursor:update`, `typing:start|stop` -> `typing:update`
- **Chat**: `chat:message` (broadcast to room including sender)
- **Files**: `file:create`, `file:delete`, `file:rename`, `files:updated`, `file:active` (per-user), `file:lock`, `file:unlock`, `file:locks`
- **Versions**: `version:request`, `version:list`, `version:save`, `version:restore`
- **WebRTC**: `webrtc:offer`, `webrtc:answer`, `webrtc:ice-candidate`, `webrtc:user-joined`, `webrtc:user-left`

### REST API
- `POST /api/auth/guest` - Create guest session
- `GET /api/auth/me` - Get current user
- `POST /api/auth/logout` - Clear session
- `POST /api/rooms` - Create new room
- `GET /api/rooms/:roomId` - Get room details
- `GET /api/rooms/:roomId/versions` - List version history

### Frontend Architecture
- **State**: Zustand store ([client/src/store/useRoomStore.ts](client/src/store/useRoomStore.ts))
- **Socket Hook**: [client/src/hooks/useRoomSocket.ts](client/src/hooks/useRoomSocket.ts)
- **WebRTC Hook**: [client/src/hooks/useWebRTC.ts](client/src/hooks/useWebRTC.ts)
- **Components**: Room gate, editor pane, file tree, chat panel, presence list, media panel, version history

### Backend Architecture
- **Room Store**: In-memory with MongoDB persistence ([server/src/services/roomStore.ts](server/src/services/roomStore.ts))
- **Models**: Mongoose schemas for rooms/files/versions ([server/src/models](server/src/models))
- **Routes**: REST endpoints ([server/src/routes](server/src/routes))
- **Controllers**: Business logic ([server/src/controllers](server/src/controllers))
- **Middleware**: Auth session checks ([server/src/middleware/auth.ts](server/src/middleware/auth.ts))
- **Config**: Env, DB, Redis adapter setup ([server/src/config](server/src/config))

## WebRTC Setup
WebRTC uses Socket.io as signaling channel. Each peer:
1. Calls `getUserMedia`/`getDisplayMedia` for local stream
2. Creates `RTCPeerConnection` with STUN server
3. Exchanges offer/answer/ICE candidates via Socket.io
4. Renders remote streams in video elements

For production, add TURN servers to `RTCConfiguration` for NAT traversal.

## Redis Adapter (Optional)
To enable horizontal scaling:
1. Install and run Redis: `docker run -d -p 6379:6379 redis`
2. Set `REDIS_URL=redis://localhost:6379` in `server/.env`
3. Restart server; adapter auto-connects and syncs Socket.io rooms across instances

## Development Notes
- MongoDB is optional; server runs with in-memory state if `MONGO_URI` is empty
- Version snapshots saved every 30s of active editing
- CORS origin must match client URL for Socket.io/REST
- Auth uses httpOnly cookies; extend with OAuth providers as needed
- Role enforcement currently advisory; add socket middleware for strict checks

## Scripts
- Client: `npm run dev|build|preview`
- Server: `npm run dev|build|start`

## Production Checklist
- [ ] Configure TURN servers for WebRTC
- [ ] Enable Redis adapter with `REDIS_URL`
- [ ] Add OAuth providers (Google, GitHub)
- [ ] Implement strict role-based socket middleware
- [ ] Add rate limiting and input validation
- [ ] Set up SSL/TLS certificates
- [ ] Configure MongoDB with auth and backups
- [ ] Add monitoring (PM2, logs aggregation)
- [ ] Set secure cookie flags in production
- [ ] Run `npm audit fix` to resolve vulnerabilities

## Resume Highlights
This project demonstrates:
- **Real-time Systems**: Socket.io with bidirectional event streams, presence tracking, conflict handling
- **WebRTC Integration**: Peer-to-peer video/audio/screen with signaling via WebSocket
- **Full-Stack Development**: TypeScript across React + Node.js with shared types and patterns
- **Scalable Architecture**: Redis adapter for multi-instance Socket.io, modular backend design
- **Modern Tooling**: Vite, Monaco Editor, Zustand, Tailwind CSS, Docker Compose
- **Collaboration Features**: Multi-user code editing, chat, version control, role management

## License
MIT

