#!/bin/sh
set -e

echo "Starting Claude Voice Bot..."

# Check if Claude Code is authenticated
if ! claude --version > /dev/null 2>&1; then
  echo "Error: Claude Code is not installed or not accessible"
  exit 1
fi

echo "Claude Code version: $(claude --version)"

# Start frontend server in background
echo "Starting frontend server on port 3000..."
serve -s /app/frontend/dist -l 3000 &

# Start backend server
echo "Starting backend server on port 8080..."
cd /app/backend
exec node dist/index.js
