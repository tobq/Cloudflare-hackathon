import { spawn, ChildProcess } from 'child_process';
import { EventEmitter } from 'events';
import { ClaudeCodeResponse } from './types.js';

export class ClaudeCodeClient extends EventEmitter {
  private process: ChildProcess | null = null;
  private buffer: string = '';

  constructor() {
    super();
  }

  async sendMessage(message: string): Promise<void> {
    console.log('[Claude Code] Sending message:', message.substring(0, 100) + '...');

    // Spawn Claude Code in headless mode with streaming JSON output
    this.process = spawn('claude', [
      '-p',
      message,
      '--output-format',
      'stream-json',
      '--no-interactive'
    ], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env }
    });

    this.process.stdout?.setEncoding('utf8');
    this.process.stderr?.setEncoding('utf8');

    // Handle stdout (streaming JSON responses)
    this.process.stdout?.on('data', (chunk: string) => {
      this.buffer += chunk;
      this.processBuffer();
    });

    // Handle stderr (errors and logs)
    this.process.stderr?.on('data', (chunk: string) => {
      console.error('[Claude Code stderr]:', chunk);
    });

    // Handle process completion
    this.process.on('close', (code) => {
      console.log(`[Claude Code] Process exited with code ${code}`);
      this.emit('complete');
      this.process = null;
      this.buffer = '';
    });

    // Handle errors
    this.process.on('error', (error) => {
      console.error('[Claude Code] Process error:', error);
      this.emit('error', {
        type: 'error',
        error: error.message
      });
    });
  }

  private processBuffer(): void {
    const lines = this.buffer.split('\n');
    this.buffer = lines.pop() || ''; // Keep the last incomplete line in buffer

    for (const line of lines) {
      if (line.trim()) {
        try {
          const parsed = JSON.parse(line);
          this.handleResponse(parsed);
        } catch (e) {
          // Not valid JSON, might be partial or plain text
          console.log('[Claude Code output]:', line);
          this.emit('response', {
            type: 'text',
            content: line
          });
        }
      }
    }
  }

  private handleResponse(data: any): void {
    // Parse different types of Claude Code responses
    if (data.type === 'thinking') {
      this.emit('response', {
        type: 'thinking',
        content: data.content
      } as ClaudeCodeResponse);
    } else if (data.type === 'tool_use') {
      this.emit('response', {
        type: 'tool_use',
        toolName: data.name,
        toolInput: data.input,
        content: `Using tool: ${data.name}`
      } as ClaudeCodeResponse);
    } else if (data.type === 'text') {
      this.emit('response', {
        type: 'text',
        content: data.content
      } as ClaudeCodeResponse);
    } else {
      // Forward any other data
      this.emit('response', data);
    }
  }

  stop(): void {
    if (this.process) {
      this.process.kill('SIGTERM');
      this.process = null;
      this.buffer = '';
    }
  }
}
