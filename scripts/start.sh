#!/bin/sh
# Khởi động 1 lệnh: Tailscale Funnel (tunnel công khai, URL cố định) + local server (API + bot Telegram).
# Ctrl+C tắt server; Funnel vẫn chạy nền (tắt bằng: tailscale funnel --https=443 off).
set -e
cd "$(dirname "$0")/.."
PORT=${PORT:-8787}

if ! tailscale status >/dev/null 2>&1; then
  echo "Tailscale chưa sẵn sàng. Chạy: sudo brew services start tailscale" >&2
  exit 1
fi

# Funnel phải trỏ vào proxy tĩnh 8901 khi proxy đang sống (nó forward POST xuống
# 8787 và phục vụ file tĩnh docs/, index.html). Chỉ bật funnel cho 8787 nếu KHÔNG
# có proxy — bật 8787 trong khi proxy sống sẽ làm mất toàn bộ file tĩnh (404 hàng loạt).
PROXY_PORT=${PROXY_PORT:-8901}
if tailscale funnel status 2>/dev/null | grep -q "http://127.0.0.1:$PROXY_PORT"; then
  :   # funnel đã trỏ proxy — để yên
elif lsof -nP -iTCP:"$PROXY_PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Funnel đang trỏ chỗ khác nhưng proxy :$PROXY_PORT sống — trỏ lại proxy ..."
  tailscale funnel --bg --yes --set-path=/ "$PROXY_PORT"
elif ! tailscale funnel status 2>/dev/null | grep -q "http://127.0.0.1:$PORT"; then
  echo "Bật Funnel cho :$PORT ..."
  tailscale funnel --bg --yes "$PORT"
fi

URL=$(tailscale funnel status 2>/dev/null | grep -oE 'https://[^ ]+\.ts\.net' | head -1)
echo "Tunnel: ${URL:-chưa có}"

if lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Cổng $PORT đang bận — server local có thể đã chạy rồi. Dừng nó trước: pkill -f local-server.mjs" >&2
  exit 1
fi

node scripts/local-server.mjs
