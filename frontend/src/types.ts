export interface ServerMessage {
  type: 'audio' | 'text' | 'status' | 'error' | 'pong';
  data?: string;
  status?: string;
  error?: string;
  format?: 'pcm16';
  sampleRate?: number;
}

export interface ClientMessage {
  type: 'audio' | 'text' | 'ping';
  data?: string;
  format?: 'pcm16';
  sampleRate?: number;
}

export interface ChatMessage {
  id: string;
  text: string;
  sender: 'user' | 'assistant' | 'system';
  timestamp: Date;
}
