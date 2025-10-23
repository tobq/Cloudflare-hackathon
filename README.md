# Claude Voice Bot

A mobile-friendly voice chat interface for Claude Code that lets you control Claude with your voice. Built with Node.js, TypeScript, React, and the OpenAI Realtime API.

## Features

- **Voice Interaction**: Continuous speech recognition with voice activity detection (VAD)
- **Real-time Communication**: WebSocket-based architecture for low-latency voice chat
- **Mobile Optimized**: PWA-enabled responsive design for mobile devices
- **Claude Code Integration**: Full access to Claude Code's file system operations, bash commands, and tools
- **OpenAI Realtime API**: High-quality speech-to-text and text-to-speech with built-in VAD

## Architecture

```
┌─────────────────────────────┐
│  Mobile Frontend            │
│  - Audio recording          │
│  - Audio playback           │
│  - WebSocket client         │
└──────────┬──────────────────┘
           │ WebSocket
           │
┌──────────▼──────────────────────────┐
│  Backend Server (Node.js + TS)      │
│  ├─ WebSocket Server                │
│  ├─ OpenAI Realtime API (STT/TTS)   │
│  └─ Claude Code Subprocess          │
└─────────────────────────────────────┘
```

## Prerequisites

- **Node.js** >= 20.0.0
- **npm** >= 10.0.0
- **Claude Code** installed and authenticated (`npm install -g @anthropic-ai/claude-code`)
- **OpenAI API Key** with access to the Realtime API
- **Modern browser** with microphone support (Chrome, Safari, Edge, Firefox)

## Quick Start

### 1. Clone and Install

```bash
git clone <repository-url>
cd Cloudflare-hackathon
npm run install:all
```

### 2. Configure Environment

**Backend** (required):
```bash
cp .env.example .env
```

Edit `.env` and add your OpenAI API key:
```
OPENAI_API_KEY=your_openai_api_key_here
PORT=8080
NODE_ENV=development
```

**Frontend** (optional):
```bash
cd frontend
cp .env.example .env
```

Edit `frontend/.env` to set the backend URL (defaults to same host):
```
VITE_BACKEND_WS_URL=ws://localhost:8080
```

### 3. Authenticate Claude Code

Make sure Claude Code is authenticated on the server:
```bash
claude --version
# If not authenticated, run:
# claude
# Then follow the login prompts
```

### 4. Run Development Servers

**Option A: Run both in separate terminals**
```bash
# Terminal 1: Backend
npm run dev:backend

# Terminal 2: Frontend
npm run dev:frontend
```

**Option B: Run with tmux or screen**
```bash
# Backend
tmux new -s backend "npm run dev:backend"

# Frontend
tmux new -s frontend "npm run dev:frontend"
```

### 5. Access the Application

- **Frontend**: http://localhost:3000
- **Backend**: http://localhost:8080

Open the frontend URL on your mobile device (make sure it's on the same network and use your computer's IP address).

## Production Deployment

### Option 1: Docker (Recommended)

**Build and run with Docker Compose:**
```bash
# 1. Authenticate Claude Code on host machine first
claude --version

# 2. Set your OpenAI API key
export OPENAI_API_KEY=your_api_key_here

# 3. Build and run
docker-compose up -d
```

**Manual Docker build:**
```bash
docker build -t claude-voice-bot .

docker run -d \
  -p 8080:8080 \
  -p 3000:3000 \
  -e OPENAI_API_KEY=your_api_key_here \
  -v ~/.claude:/root/.claude:ro \
  --name claude-voice-bot \
  claude-voice-bot
```

### Option 2: Digital Ocean Droplet

**1. Create a Droplet:**
- Choose Ubuntu 22.04 LTS
- Minimum: 2GB RAM, 1 vCPU
- Enable monitoring

**2. SSH into your droplet:**
```bash
ssh root@your-droplet-ip
```

**3. Install dependencies:**
```bash
# Update system
apt update && apt upgrade -y

# Install Node.js 20
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt install -y nodejs

# Install Claude Code
npm install -g @anthropic-ai/claude-code

# Authenticate Claude Code
claude
# Follow login prompts
```

**4. Clone and setup:**
```bash
git clone <repository-url>
cd Cloudflare-hackathon

npm run install:all

# Configure environment
cp .env.example .env
nano .env  # Add your OPENAI_API_KEY
```

**5. Build for production:**
```bash
npm run build
```

**6. Run with PM2 (process manager):**
```bash
# Install PM2
npm install -g pm2

# Start backend
cd backend
pm2 start dist/index.js --name claude-bot-backend

# Start frontend
cd ../frontend
pm2 serve dist 3000 --name claude-bot-frontend --spa

# Save PM2 configuration
pm2 save
pm2 startup
```

**7. Configure firewall:**
```bash
ufw allow 22    # SSH
ufw allow 80    # HTTP
ufw allow 443   # HTTPS
ufw allow 8080  # Backend
ufw allow 3000  # Frontend
ufw enable
```

**8. Setup Nginx reverse proxy (optional but recommended):**
```bash
apt install -y nginx

# Create Nginx config
nano /etc/nginx/sites-available/claude-bot
```

Add this configuration:
```nginx
server {
    listen 80;
    server_name your-domain.com;

    # Frontend
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    # Backend WebSocket
    location /ws {
        proxy_pass http://localhost:8080;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

Enable the site:
```bash
ln -s /etc/nginx/sites-available/claude-bot /etc/nginx/sites-enabled/
nginx -t
systemctl restart nginx
```

**9. Setup SSL with Let's Encrypt (recommended):**
```bash
apt install -y certbot python3-certbot-nginx
certbot --nginx -d your-domain.com
```

## Usage

1. **Grant Microphone Permission**: When prompted, allow microphone access
2. **Start Speaking**: The app automatically starts listening when connected
3. **Voice Activity Detection**: Speaks naturally - the app detects when you're done speaking
4. **Get Responses**: Claude processes your request and responds with voice

## Development

### Project Structure

```
.
├── backend/
│   ├── src/
│   │   ├── index.ts              # Entry point
│   │   ├── websocket-server.ts   # WebSocket server
│   │   ├── openai-client.ts      # OpenAI Realtime API
│   │   ├── claude-code-client.ts # Claude Code subprocess
│   │   └── types.ts              # Shared types
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── App.tsx               # Main component
│   │   ├── App.css               # Styles
│   │   ├── useWebSocket.ts       # WebSocket hook
│   │   ├── audioUtils.ts         # Audio recording/playback
│   │   ├── types.ts              # Shared types
│   │   └── main.tsx              # Entry point
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
├── Dockerfile
├── docker-compose.yml
└── package.json
```

### API Reference

**Backend WebSocket Messages:**

Client → Server:
```typescript
{
  type: 'audio' | 'text' | 'ping',
  data?: string,           // base64 audio or text
  format?: 'pcm16',
  sampleRate?: number
}
```

Server → Client:
```typescript
{
  type: 'audio' | 'text' | 'status' | 'error' | 'pong',
  data?: string,           // base64 audio or text
  status?: string,
  error?: string,
  format?: 'pcm16',
  sampleRate?: number
}
```

## Troubleshooting

### Claude Code Not Found
```bash
# Verify installation
claude --version

# If not installed
npm install -g @anthropic-ai/claude-code

# If PATH issue
which claude
echo $PATH
```

### Microphone Not Working
- Check browser permissions (Settings → Privacy → Microphone)
- Ensure HTTPS is used (required for microphone on mobile)
- Try a different browser

### WebSocket Connection Failed
- Check backend is running on correct port
- Verify firewall allows WebSocket connections
- Check `VITE_BACKEND_WS_URL` in frontend `.env`

### OpenAI API Errors
- Verify API key is valid
- Check you have access to Realtime API (might need waitlist approval)
- Monitor rate limits and quotas

### Audio Quality Issues
- Check network latency (ping your server)
- Reduce background noise
- Use headphones to prevent echo

## Performance Tips

- **Network**: Deploy backend close to your users for low latency
- **Resources**: Minimum 2GB RAM recommended for Claude Code subprocess
- **Caching**: Consider caching frequent Claude responses
- **Audio**: Adjust VAD sensitivity in `openai-client.ts` for your environment

## Security Considerations

- All API keys are stored on the backend only
- Frontend never exposes sensitive credentials
- Consider adding authentication for production use
- Use HTTPS/WSS in production
- Implement rate limiting to prevent abuse

## Future Enhancements

- [ ] Add authentication/authorization
- [ ] Implement rate limiting
- [ ] Add ElevenLabs TTS option for higher quality voices
- [ ] Support multiple concurrent users
- [ ] Add conversation history persistence
- [ ] Implement Claude Code context management
- [ ] Add push notifications for long-running tasks
- [ ] Support file upload/download via voice

## Contributing

Contributions are welcome! Please open an issue or submit a pull request.

## License

MIT

## Acknowledgments

- [Anthropic](https://www.anthropic.com/) for Claude and Claude Code
- [OpenAI](https://openai.com/) for the Realtime API
- Built for the Cloudflare Hackathon
