#!/bin/bash

echo ""
echo "Starting NEON BLADE..."
echo ""

# Try Node.js first
if command -v node &> /dev/null; then
    echo "Found Node.js - starting server..."
    node serve.js
    exit 0
fi

# Try npx
if command -v npx &> /dev/null; then
    echo "Found npx - starting server..."
    npx serve -l 3000 &
    sleep 2

    # Open browser
    if [[ "$OSTYPE" == "darwin"* ]]; then
        open http://localhost:3000
    else
        xdg-open http://localhost:3000 2>/dev/null || echo "Open http://localhost:3000 in your browser"
    fi
    wait
    exit 0
fi

# Fallback message
echo ""
echo "================================================"
echo "  No server found! Install Node.js from:"
echo "  https://nodejs.org/"
echo ""
echo "  Or use VS Code with Live Server extension"
echo "================================================"
echo ""
