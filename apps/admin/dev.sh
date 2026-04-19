#!/bin/bash

echo "======================================"
echo "  Victor Admin Dev Server Manager"
echo "======================================"

# Check if a dev server is already running on port 8088
PID=$(lsof -ti:8088 2>/dev/null)

if [ ! -z "$PID" ]; then
    echo "⚠️  Found existing dev server running on port 8088 (PID: $PID)"
    echo "🔄 Stopping old server..."
    kill -9 $PID 2>/dev/null
    sleep 2
    echo "✅ Old server stopped"
fi

# Also check for any vue-cli-service processes
VUE_PIDS=$(pgrep -f "vue-cli-service.*admin-main2" 2>/dev/null)
if [ ! -z "$VUE_PIDS" ]; then
    echo "🔄 Cleaning up vue-cli-service processes..."
    echo "$VUE_PIDS" | xargs kill -9 2>/dev/null
    sleep 1
fi

echo ""
echo "🚀 Starting dev server..."
echo "======================================"
echo ""

# Start the dev server
yarn serve
