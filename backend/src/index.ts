import http from 'http';
import dotenv from 'dotenv';
import { VoiceBotWebSocketServer } from './websocket-server.js';

// Load environment variables
dotenv.config();

const PORT = parseInt(process.env.PORT || '8080', 10);
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

if (!OPENAI_API_KEY) {
  console.error('Error: OPENAI_API_KEY environment variable is required');
  process.exit(1);
}

// Create HTTP server
const server = http.createServer((req, res) => {
  // Health check endpoint
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok' }));
    return;
  }

  // CORS headers for frontend
  res.writeHead(200, {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'text/plain'
  });

  res.end('Claude Code Voice Bot Server\n\nConnect via WebSocket to start voice chat.');
});

// Initialize WebSocket server
const wss = new VoiceBotWebSocketServer(server, OPENAI_API_KEY);

// Start server
server.listen(PORT, '0.0.0.0', () => {
  console.log(`
╔════════════════════════════════════════════════╗
║   Claude Code Voice Bot - Backend Server      ║
╚════════════════════════════════════════════════╝

Server running on: http://0.0.0.0:${PORT}
WebSocket endpoint: ws://0.0.0.0:${PORT}

Ready to accept voice chat connections!

Prerequisites:
  - Claude Code must be installed and authenticated
  - Run: claude --version (to verify installation)
  - OpenAI API Key: ${OPENAI_API_KEY ? '✓ Configured' : '✗ Missing'}

Press Ctrl+C to stop the server
  `);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n[Server] Shutting down gracefully...');
  wss.close();
  server.close(() => {
    console.log('[Server] Server closed');
    process.exit(0);
  });
});

process.on('SIGTERM', () => {
  console.log('\n[Server] Received SIGTERM, shutting down...');
  wss.close();
  server.close(() => {
    console.log('[Server] Server closed');
    process.exit(0);
  });
});
