import { RoomModel } from '../models/Room.js';

export const seedDatabase = async () => {
  try {
    // Check if data already exists
    const count = await RoomModel.countDocuments();
    if (count > 0) {
      console.log('[seed] Database already populated, skipping seed');
      return;
    }

    console.log('[seed] Populating database with sample data...');

    const sampleRooms = [
      {
        roomId: 'demo-react-app',
        files: [
          {
            id: 'file-1',
            name: 'App.tsx',
            language: 'typescript',
            content: `import React, { useState } from 'react';
import './App.css';

export function App() {
  const [count, setCount] = useState(0);

  return (
    <div className="App">
      <h1>Vite + React + TypeScript</h1>
      <button onClick={() => setCount(count + 1)}>
        count is {count}
      </button>
      <p>
        Edit <code>src/App.tsx</code> and save to test HMR
      </p>
    </div>
  );
}

export default App;`,
          },
          {
            id: 'file-2',
            name: 'main.tsx',
            language: 'typescript',
            content: `import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)`,
          },
          {
            id: 'file-3',
            name: 'hooks/useCounter.ts',
            language: 'typescript',
            content: `import { useState, useCallback } from 'react';

export const useCounter = (initialValue = 0) => {
  const [count, setCount] = useState(initialValue);

  const increment = useCallback(() => setCount(c => c + 1), []);
  const decrement = useCallback(() => setCount(c => c - 1), []);
  const reset = useCallback(() => setCount(initialValue), [initialValue]);

  return { count, increment, decrement, reset };
};`,
          },
        ],
        versions: [
          {
            id: 'v-1',
            createdAt: new Date(Date.now() - 3600000),
            files: [
              {
                id: 'file-1',
                name: 'App.tsx',
                language: 'typescript',
                content: `import React, { useState } from 'react';

export function App() {
  const [count, setCount] = useState(0);
  return (
    <div>
      <h1>Vite + React</h1>
      <button onClick={() => setCount(count + 1)}>
        count is {count}
      </button>
    </div>
  );
}`,
              },
            ],
          },
          {
            id: 'v-2',
            createdAt: new Date(Date.now() - 1800000),
            files: [
              {
                id: 'file-1',
                name: 'App.tsx',
                language: 'typescript',
                content: `import React, { useState } from 'react';
import './App.css';

export function App() {
  const [count, setCount] = useState(0);

  return (
    <div className="App">
      <h1>Vite + React + TypeScript</h1>
      <button onClick={() => setCount(count + 1)}>
        count is {count}
      </button>
    </div>
  );
}`,
              },
            ],
          },
        ],
        createdAt: new Date(Date.now() - 7200000),
        updatedAt: new Date(),
        sampleUsers: [
          { id: 'user-1', name: 'Alice', role: 'owner', color: '#22d3ee', isOnline: true },
          { id: 'user-2', name: 'Bob', role: 'editor', color: '#a855f7', isOnline: true },
          { id: 'user-3', name: 'Charlie', role: 'viewer', color: '#f97316', isOnline: false },
        ],
        messages: [
          { id: '1', sender: 'system', message: 'Alice joined', timestamp: new Date(Date.now() - 1800000), system: true },
          { id: '2', sender: 'Alice', message: 'Hey everyone! I just created this React template. Let me know what you think!', timestamp: new Date(Date.now() - 1750000) },
          { id: '3', sender: 'system', message: 'Bob joined', timestamp: new Date(Date.now() - 1700000), system: true },
          { id: '4', sender: 'Bob', message: 'Looks great Alice! Can we add TypeScript strict mode?', timestamp: new Date(Date.now() - 1650000) },
          { id: '5', sender: 'Alice', message: 'Sure! I just added tsconfig enhancements. Check the latest version.', timestamp: new Date(Date.now() - 1600000) },
          { id: '6', sender: 'system', message: 'Charlie joined', timestamp: new Date(Date.now() - 1500000), system: true },
          { id: '7', sender: 'Charlie', message: 'Nice setup! Very clean code. 👍', timestamp: new Date(Date.now() - 1450000) },
          { id: '8', sender: 'Bob', message: 'Should we add testing with Vitest?', timestamp: new Date(Date.now() - 1200000) },
          { id: '9', sender: 'Alice', message: 'That\'s a great idea! I\'ll add it to v3.', timestamp: new Date(Date.now() - 1100000) },
        ],
      },
      {
        roomId: 'python-webserver',
        files: [
          {
            id: 'file-1',
            name: 'server.py',
            language: 'python',
            content: `#!/usr/bin/env python3
"""
Simple HTTP WebServer with request logging
"""
import http.server
import socketserver
from datetime import datetime

PORT = 8000

class RequestHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        timestamp = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
        print(f'[{timestamp}] {format % args}')

def run_server():
    handler = RequestHandler
    with socketserver.TCPServer(("", PORT), handler) as httpd:
        print(f'Server running at http://localhost:{PORT}')
        print('Press Ctrl+C to stop')
        httpd.serve_forever()

if __name__ == '__main__':
    run_server()`,
          },
          {
            id: 'file-2',
            name: 'requirements.txt',
            language: 'text',
            content: `Flask==2.3.0
requests==2.31.0
python-dotenv==1.0.0`,
          },
        ],
        versions: [
          {
            id: 'v-1',
            createdAt: new Date(Date.now() - 5400000),
            files: [
              {
                id: 'file-1',
                name: 'server.py',
                language: 'python',
                content: `#!/usr/bin/env python3
import http.server
import socketserver

PORT = 8000

with socketserver.TCPServer(("", PORT), http.server.SimpleHTTPRequestHandler) as httpd:
    print(f'Server running at http://localhost:{PORT}')
    httpd.serve_forever()`,
              },
            ],
          },
        ],
        createdAt: new Date(Date.now() - 3600000),
        updatedAt: new Date(),
        sampleUsers: [
          { id: 'user-1', name: 'David', role: 'owner', color: '#84cc16', isOnline: true },
          { id: 'user-2', name: 'Eve', role: 'editor', color: '#38bdf8', isOnline: false },
        ],
        messages: [
          { id: '1', sender: 'system', message: 'David joined', timestamp: new Date(Date.now() - 1200000), system: true },
          { id: '2', sender: 'David', message: 'Simple HTTP server demo. Great for learning!', timestamp: new Date(Date.now() - 1100000) },
          { id: '3', sender: 'system', message: 'Eve joined', timestamp: new Date(Date.now() - 900000), system: true },
          { id: '4', sender: 'Eve', message: 'Is this production-ready?', timestamp: new Date(Date.now() - 850000) },
          { id: '5', sender: 'David', message: 'No, it\'s just for learning. Use a real framework like Flask for production.', timestamp: new Date(Date.now() - 800000) },
        ],
      },
      {
        roomId: 'tutorial-nodejs',
        files: [
          {
            id: 'file-1',
            name: 'index.js',
            language: 'javascript',
            content: `const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date() });
});

app.post('/api/data', (req, res) => {
  const { message } = req.body;
  res.json({ received: message, echoed: true });
});

// Error handling
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

// Start server
app.listen(PORT, () => {
  console.log(\`Server running on port \${PORT}\`);
});`,
          },
          {
            id: 'file-2',
            name: 'package.json',
            language: 'json',
            content: `{
  "name": "nodejs-api",
  "version": "1.0.0",
  "description": "Simple Node.js API",
  "main": "index.js",
  "scripts": {
    "start": "node index.js",
    "dev": "nodemon index.js"
  },
  "dependencies": {
    "express": "^4.18.2",
    "cors": "^2.8.5",
    "dotenv": "^16.3.1"
  },
  "devDependencies": {
    "nodemon": "^3.0.1"
  }
}`,
          },
        ],
        versions: [],
        createdAt: new Date(Date.now() - 7200000),
        updatedAt: new Date(),
        sampleUsers: [
          { id: 'user-1', name: 'Frank', role: 'owner', color: '#f43f5e', isOnline: true },
          { id: 'user-2', name: 'Grace', role: 'editor', color: '#06b6d4', isOnline: true },
          { id: 'user-3', name: 'Henry', role: 'viewer', color: '#fbbf24', isOnline: false },
        ],
        messages: [
          { id: '1', sender: 'system', message: 'Frank joined', timestamp: new Date(Date.now() - 2400000), system: true },
          { id: '2', sender: 'Frank', message: 'Welcome to our Node.js API tutorial! We\'ll build an Express server with CORS.', timestamp: new Date(Date.now() - 2350000) },
          { id: '3', sender: 'system', message: 'Grace joined', timestamp: new Date(Date.now() - 2000000), system: true },
          { id: '4', sender: 'Grace', message: 'Great! I want to learn about middleware. Can you explain?', timestamp: new Date(Date.now() - 1950000) },
          { id: '5', sender: 'Frank', message: 'Sure! Middleware is a function that has access to req and res. It\'s powerful for auth, logging, etc.', timestamp: new Date(Date.now() - 1900000) },
          { id: '6', sender: 'system', message: 'Henry joined', timestamp: new Date(Date.now() - 1500000), system: true },
          { id: '7', sender: 'Henry', message: 'Just watching and learning 👀', timestamp: new Date(Date.now() - 1450000) },
          { id: '8', sender: 'Grace', message: 'Should we add error handling middleware?', timestamp: new Date(Date.now() - 1200000) },
          { id: '9', sender: 'Frank', message: 'Excellent question! I\'ll add it in the next iteration.', timestamp: new Date(Date.now() - 1100000) },
        ],
      },
    ];

    // Insert sample rooms
    await RoomModel.insertMany(sampleRooms);
    console.log('[seed] ✓ Inserted 3 sample rooms with 11 sample users and realistic chat history');
  } catch (error) {
    console.error('[seed] Error populating database:', error);
  }
};
