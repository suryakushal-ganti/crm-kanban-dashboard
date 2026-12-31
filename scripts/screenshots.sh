#!/usr/bin/env bash
# Regenerate 1280x720 screenshots locally with headless Chrome/Chromium.
# Usage: CHROME=/path/to/chrome bash scripts/screenshots.sh
# Serves the project on a local port, captures each page, then stops the server.
set -euo pipefail
cd "$(dirname "$0")/.."
CHROME="${CHROME:-$(command -v chromium || command -v chromium-browser || command -v google-chrome || command -v google-chrome-stable || echo /opt/meta-chromium/chrome)}"
PORT="${PORT:-8766}"
mkdir -p assets/screenshots
python3 -m http.server "$PORT" >/dev/null 2>&1 &
SERVER_PID=$!
trap 'kill "$SERVER_PID" 2>/dev/null || true' EXIT
sleep 1
for page in today hygiene deals; do
  "$CHROME" --headless=new --disable-gpu --no-sandbox --hide-scrollbars \
    --window-size=1280,720 --virtual-time-budget=6000 \
    --screenshot="assets/screenshots/${page}.png" \
    "http://127.0.0.1:${PORT}/index.html#${page}" >/dev/null 2>&1
  echo "assets/screenshots/${page}.png"
done
cp assets/screenshots/today.png assets/thumbnail.png
echo "assets/thumbnail.png (copy of today)"
