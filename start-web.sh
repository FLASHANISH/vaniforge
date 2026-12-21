#!/bin/sh
# Start the VaniForge web app on http://127.0.0.1:8080
set -e
cd "$(dirname "$0")"
echo "VaniForge web app: http://127.0.0.1:8080"
python3 -m http.server 8080
