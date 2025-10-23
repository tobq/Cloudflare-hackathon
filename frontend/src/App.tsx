import { useState, useEffect, useRef } from 'react';
import { useWebSocket } from './useWebSocket';
import { AudioRecorder, AudioPlayer } from './audioUtils';
import { ChatMessage, ServerMessage } from './types';
import './App.css';

// Get WebSocket URL from environment or use default
const WS_URL = import.meta.env.VITE_BACKEND_WS_URL ||
  `ws://${window.location.hostname}:8080`;

function App() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [status, setStatus] = useState<string>('Connecting...');
  const [isRecording, setIsRecording] = useState(false);
  const [error, setError] = useState<string>('');

  const audioRecorderRef = useRef<AudioRecorder | null>(null);
  const audioPlayerRef = useRef<AudioPlayer | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Initialize audio
  useEffect(() => {
    audioPlayerRef.current = new AudioPlayer();

    return () => {
      audioPlayerRef.current?.close();
    };
  }, []);

  // Handle WebSocket messages
  const handleMessage = (message: ServerMessage) => {
    switch (message.type) {
      case 'status':
        setStatus(message.status || 'Unknown status');
        if (message.status === 'ready') {
          setError('');
          addMessage('System', 'system', 'Connected! Start speaking to chat with Claude Code.');
        } else if (message.status === 'listening') {
          setStatus('Listening...');
        } else if (message.status === 'processing') {
          setStatus('Processing...');
        } else if (message.status === 'thinking') {
          setStatus('Claude is thinking...');
        } else if (message.status?.startsWith('Using tool:')) {
          setStatus(message.status);
        }
        break;

      case 'text':
        if (message.data) {
          // Parse "You: " or "Claude: " prefix
          const text = message.data;
          if (text.startsWith('You: ')) {
            addMessage(text.substring(5), 'user');
          } else if (text.startsWith('Claude: ')) {
            addMessage(text.substring(8), 'assistant');
          } else {
            addMessage(text, 'assistant');
          }
        }
        break;

      case 'audio':
        if (message.data && audioPlayerRef.current) {
          audioPlayerRef.current.playAudio(message.data);
        }
        break;

      case 'error':
        setError(message.error || 'Unknown error');
        addMessage(message.error || 'Unknown error', 'system');
        break;
    }
  };

  const { isConnected, send } = useWebSocket({
    url: WS_URL,
    onMessage: handleMessage,
    onOpen: () => {
      console.log('[App] WebSocket opened');
    },
    onClose: () => {
      setStatus('Disconnected');
      setIsRecording(false);
    },
    onError: (error) => {
      console.error('[App] WebSocket error:', error);
      setError('Connection error');
    }
  });

  const addMessage = (text: string, sender: 'user' | 'assistant' | 'system', customText?: string) => {
    const newMessage: ChatMessage = {
      id: Date.now().toString(),
      text: customText || text,
      sender,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, newMessage]);
  };

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const startRecording = async () => {
    if (!isConnected) {
      setError('Not connected to server');
      return;
    }

    try {
      audioRecorderRef.current = new AudioRecorder();
      await audioRecorderRef.current.start((audioData) => {
        send({
          type: 'audio',
          data: audioData,
          format: 'pcm16',
          sampleRate: 24000
        });
      });

      setIsRecording(true);
      setError('');
    } catch (error) {
      console.error('[App] Failed to start recording:', error);
      setError('Failed to access microphone. Please grant permission.');
    }
  };

  const stopRecording = () => {
    if (audioRecorderRef.current) {
      audioRecorderRef.current.stop();
      audioRecorderRef.current = null;
    }
    setIsRecording(false);
  };

  const toggleRecording = () => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  // Start recording automatically when connected
  useEffect(() => {
    if (isConnected && status === 'Connected! Start speaking to chat with Claude Code.' && !isRecording) {
      setTimeout(() => {
        startRecording();
      }, 500);
    }
  }, [isConnected, status]);

  return (
    <div className="app">
      <header className="header">
        <h1>Claude Voice Bot</h1>
        <div className="connection-status">
          <span className={`status-dot ${isConnected ? 'connected' : 'disconnected'}`}></span>
          <span>{isConnected ? 'Connected' : 'Disconnected'}</span>
        </div>
      </header>

      <div className="messages-container">
        {messages.length === 0 && (
          <div className="empty-state">
            <div className="empty-icon">🎤</div>
            <h2>Ready to Chat</h2>
            <p>Tap the microphone to start talking with Claude Code</p>
          </div>
        )}

        {messages.map((msg) => (
          <div key={msg.id} className={`message ${msg.sender}`}>
            <div className="message-content">
              <div className="message-header">
                <span className="message-sender">
                  {msg.sender === 'user' ? 'You' : msg.sender === 'assistant' ? 'Claude' : 'System'}
                </span>
                <span className="message-time">
                  {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              <div className="message-text">{msg.text}</div>
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <div className="controls">
        <div className="status-bar">
          <span className="status-text">{status}</span>
          {error && <span className="error-text">{error}</span>}
        </div>

        <button
          className={`record-button ${isRecording ? 'recording' : ''}`}
          onClick={toggleRecording}
          disabled={!isConnected}
        >
          <div className="record-icon">
            {isRecording ? (
              <svg viewBox="0 0 24 24" fill="currentColor">
                <rect x="6" y="6" width="12" height="12" rx="2" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 15c1.66 0 3-1.34 3-3V6c0-1.66-1.34-3-3-3S9 4.34 9 6v6c0 1.66 1.34 3 3 3z" />
                <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
              </svg>
            )}
          </div>
          <span className="record-text">
            {isRecording ? 'Listening...' : 'Tap to Talk'}
          </span>
        </button>

        {isRecording && (
          <div className="audio-visualizer">
            <div className="wave"></div>
            <div className="wave"></div>
            <div className="wave"></div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
