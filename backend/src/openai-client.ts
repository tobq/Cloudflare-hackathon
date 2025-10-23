import WebSocket from 'ws';
import { EventEmitter } from 'events';

interface OpenAIConfig {
  apiKey: string;
  model?: string;
  voice?: 'alloy' | 'echo' | 'fable' | 'onyx' | 'nova' | 'shimmer';
}

export class OpenAIRealtimeClient extends EventEmitter {
  private ws: WebSocket | null = null;
  private config: OpenAIConfig;
  private connected: boolean = false;

  constructor(config: OpenAIConfig) {
    super();
    this.config = {
      model: 'gpt-4o-realtime-preview-2024-12-17',
      voice: 'alloy',
      ...config
    };
  }

  async connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      const url = `wss://api.openai.com/v1/realtime?model=${this.config.model}`;

      this.ws = new WebSocket(url, {
        headers: {
          'Authorization': `Bearer ${this.config.apiKey}`,
          'OpenAI-Beta': 'realtime=v1'
        }
      });

      this.ws.on('open', () => {
        console.log('[OpenAI] Connected to Realtime API');
        this.connected = true;

        // Configure session with VAD enabled
        this.sendMessage({
          type: 'session.update',
          session: {
            modalities: ['text', 'audio'],
            instructions: 'You are a helpful assistant. Convert speech to text.',
            voice: this.config.voice,
            input_audio_format: 'pcm16',
            output_audio_format: 'pcm16',
            input_audio_transcription: {
              model: 'whisper-1'
            },
            turn_detection: {
              type: 'server_vad',
              threshold: 0.5,
              prefix_padding_ms: 300,
              silence_duration_ms: 500
            }
          }
        });

        resolve();
      });

      this.ws.on('message', (data: Buffer) => {
        try {
          const message = JSON.parse(data.toString());
          this.handleMessage(message);
        } catch (e) {
          console.error('[OpenAI] Failed to parse message:', e);
        }
      });

      this.ws.on('error', (error) => {
        console.error('[OpenAI] WebSocket error:', error);
        this.emit('error', error);
        reject(error);
      });

      this.ws.on('close', () => {
        console.log('[OpenAI] Connection closed');
        this.connected = false;
        this.emit('close');
      });
    });
  }

  private handleMessage(message: any): void {
    switch (message.type) {
      case 'session.created':
      case 'session.updated':
        console.log('[OpenAI] Session updated');
        this.emit('session_ready');
        break;

      case 'conversation.item.input_audio_transcription.completed':
        // Speech-to-text complete
        console.log('[OpenAI] Transcription:', message.transcript);
        this.emit('transcription', message.transcript);
        break;

      case 'response.audio.delta':
        // Audio response chunk (TTS)
        this.emit('audio_delta', message.delta);
        break;

      case 'response.audio.done':
        console.log('[OpenAI] Audio response complete');
        this.emit('audio_done');
        break;

      case 'response.text.delta':
        // Text response chunk
        this.emit('text_delta', message.delta);
        break;

      case 'response.text.done':
        console.log('[OpenAI] Text response complete:', message.text);
        this.emit('text_done', message.text);
        break;

      case 'input_audio_buffer.speech_started':
        console.log('[OpenAI] Speech detected (VAD)');
        this.emit('speech_started');
        break;

      case 'input_audio_buffer.speech_stopped':
        console.log('[OpenAI] Speech stopped (VAD)');
        this.emit('speech_stopped');
        break;

      case 'error':
        console.error('[OpenAI] Error:', message.error);
        this.emit('error', message.error);
        break;

      default:
        // Log other message types for debugging
        if (message.type && !message.type.includes('heartbeat')) {
          console.log('[OpenAI] Message type:', message.type);
        }
    }
  }

  sendAudio(audioData: string): void {
    if (!this.connected || !this.ws) {
      console.error('[OpenAI] Not connected');
      return;
    }

    this.sendMessage({
      type: 'input_audio_buffer.append',
      audio: audioData
    });
  }

  sendText(text: string): void {
    if (!this.connected || !this.ws) {
      console.error('[OpenAI] Not connected');
      return;
    }

    // Create a conversation item with text
    this.sendMessage({
      type: 'conversation.item.create',
      item: {
        type: 'message',
        role: 'user',
        content: [
          {
            type: 'input_text',
            text: text
          }
        ]
      }
    });

    // Trigger response generation
    this.sendMessage({
      type: 'response.create',
      response: {
        modalities: ['audio', 'text']
      }
    });
  }

  private sendMessage(message: any): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    }
  }

  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
      this.connected = false;
    }
  }
}
