export interface ClientMessage {
  type: 'audio' | 'text' | 'ping';
  data?: string; // base64 audio or text content
  format?: 'pcm16' | 'g711_ulaw' | 'g711_alaw';
  sampleRate?: number;
}

export interface ServerMessage {
  type: 'audio' | 'text' | 'status' | 'error' | 'pong';
  data?: string; // base64 audio or text content
  status?: string;
  error?: string;
  format?: 'pcm16';
  sampleRate?: number;
}

export interface ClaudeCodeResponse {
  type: 'thinking' | 'tool_use' | 'text' | 'error';
  content?: string;
  toolName?: string;
  toolInput?: any;
  error?: string;
}
