import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'http';
import { ClaudeCodeClient } from './claude-code-client.js';
import { OpenAIRealtimeClient } from './openai-client.js';
import { ClientMessage, ServerMessage } from './types.js';

interface ClientConnection {
  ws: WebSocket;
  openai: OpenAIRealtimeClient;
  claude: ClaudeCodeClient | null;
  conversationBuffer: string[];
}

export class VoiceBotWebSocketServer {
  private wss: WebSocketServer;
  private clients: Map<WebSocket, ClientConnection> = new Map();
  private openaiApiKey: string;

  constructor(server: Server, openaiApiKey: string) {
    this.openaiApiKey = openaiApiKey;
    this.wss = new WebSocketServer({ server });
    this.setupWebSocketServer();
  }

  private setupWebSocketServer(): void {
    this.wss.on('connection', async (ws: WebSocket) => {
      console.log('[Server] New client connected');

      // Initialize OpenAI client for this connection
      const openai = new OpenAIRealtimeClient({
        apiKey: this.openaiApiKey
      });

      const client: ClientConnection = {
        ws,
        openai,
        claude: null,
        conversationBuffer: []
      };

      this.clients.set(ws, client);

      try {
        // Connect to OpenAI Realtime API
        await openai.connect();

        // Setup OpenAI event handlers
        this.setupOpenAIHandlers(client);

        // Send ready status
        this.sendToClient(ws, {
          type: 'status',
          status: 'ready'
        });
      } catch (error) {
        console.error('[Server] Failed to initialize:', error);
        this.sendToClient(ws, {
          type: 'error',
          error: 'Failed to initialize voice services'
        });
        ws.close();
        return;
      }

      // Handle client messages
      ws.on('message', (data: Buffer) => {
        this.handleClientMessage(ws, data);
      });

      // Handle disconnection
      ws.on('close', () => {
        console.log('[Server] Client disconnected');
        const client = this.clients.get(ws);
        if (client) {
          client.openai.disconnect();
          client.claude?.stop();
          this.clients.delete(ws);
        }
      });

      ws.on('error', (error) => {
        console.error('[Server] WebSocket error:', error);
      });
    });

    console.log('[Server] WebSocket server initialized');
  }

  private setupOpenAIHandlers(client: ClientConnection): void {
    const { ws, openai } = client;

    // When OpenAI transcribes speech to text, send it to Claude Code
    openai.on('transcription', async (transcript: string) => {
      console.log('[Server] User said:', transcript);

      // Send transcription to client for display
      this.sendToClient(ws, {
        type: 'text',
        data: `You: ${transcript}`
      });

      // Add to conversation buffer
      client.conversationBuffer.push(`User: ${transcript}`);

      // Send to Claude Code
      await this.sendToClaude(client, transcript);
    });

    // Forward audio from OpenAI (TTS) to client
    openai.on('audio_delta', (audioDelta: string) => {
      this.sendToClient(ws, {
        type: 'audio',
        data: audioDelta,
        format: 'pcm16',
        sampleRate: 24000
      });
    });

    // Speech detection events
    openai.on('speech_started', () => {
      this.sendToClient(ws, {
        type: 'status',
        status: 'listening'
      });
    });

    openai.on('speech_stopped', () => {
      this.sendToClient(ws, {
        type: 'status',
        status: 'processing'
      });
    });

    openai.on('error', (error: any) => {
      console.error('[Server] OpenAI error:', error);
      this.sendToClient(ws, {
        type: 'error',
        error: error.message || 'OpenAI error occurred'
      });
    });
  }

  private async sendToClaude(client: ClientConnection, message: string): Promise<void> {
    const { ws } = client;

    // Create new Claude Code client for this request
    const claude = new ClaudeCodeClient();
    client.claude = claude;

    this.sendToClient(ws, {
      type: 'status',
      status: 'thinking'
    });

    let responseText = '';

    // Handle Claude responses
    claude.on('response', (response) => {
      if (response.type === 'text' && response.content) {
        responseText += response.content + ' ';

        // Send text updates to client
        this.sendToClient(ws, {
          type: 'text',
          data: `Claude: ${response.content}`
        });
      } else if (response.type === 'tool_use') {
        this.sendToClient(ws, {
          type: 'status',
          status: `Using tool: ${response.toolName}`
        });
      }
    });

    claude.on('complete', () => {
      console.log('[Server] Claude response complete');

      // Send final response to OpenAI for TTS
      if (responseText.trim()) {
        client.openai.sendText(responseText.trim());
      }

      client.claude = null;
    });

    claude.on('error', (error) => {
      console.error('[Server] Claude error:', error);
      this.sendToClient(ws, {
        type: 'error',
        error: error.error || 'Claude Code error occurred'
      });
      client.claude = null;
    });

    // Send message to Claude Code
    await claude.sendMessage(message);
  }

  private handleClientMessage(ws: WebSocket, data: Buffer): void {
    const client = this.clients.get(ws);
    if (!client) return;

    try {
      const message: ClientMessage = JSON.parse(data.toString());

      switch (message.type) {
        case 'audio':
          // Forward audio to OpenAI for STT
          if (message.data) {
            client.openai.sendAudio(message.data);
          }
          break;

        case 'text':
          // Direct text message (for testing)
          if (message.data) {
            this.sendToClaude(client, message.data);
          }
          break;

        case 'ping':
          this.sendToClient(ws, { type: 'pong' });
          break;

        default:
          console.log('[Server] Unknown message type:', message.type);
      }
    } catch (e) {
      console.error('[Server] Failed to parse client message:', e);
    }
  }

  private sendToClient(ws: WebSocket, message: ServerMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  close(): void {
    this.clients.forEach((client) => {
      client.openai.disconnect();
      client.claude?.stop();
      client.ws.close();
    });
    this.wss.close();
  }
}
