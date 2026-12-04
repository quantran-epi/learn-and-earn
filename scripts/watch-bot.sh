#!/bin/sh
# Watcher cho bot learn-and-earn. Chạy bằng Bash run_in_background; vòng lặp vô hạn,
# im lặng thì 0 token, chỉ in ĐÚNG 1 event rồi exit 0. Harness báo session -> chạy lại ngay.
#
# Event = (a) dòng khớp PATTERN xuất hiện trong log kể từ offset đã lưu,
#         (b) /content/manifest fail 2 lần liên tiếp.
#
# Tại sao phải lưu offset ra đĩa: mỗi lần exit/re-arm mà không có state thì lần chạy sau
# sẽ đọc lại toàn bộ log và báo lại đúng các dòng cũ -> báo động giả lặp vô hạn.
# Log bị xoay/cắt ngắn (size < offset) -> reset offset, không báo lặp.
#
# Env: WATCH_LOG, WATCH_STATE (prefix file state), PORT, WATCH_POLL.

LOG=${WATCH_LOG:-/tmp/learn-earn-bot.log}
BASE=${WATCH_STATE:-/tmp/learn-earn-watch}
OFF="$BASE.offset"
HEALTH="$BASE.health"
LOCK="$BASE.lock"
POLL=${WATCH_POLL:-10}
PORT=${PORT:-8787}
PATTERN='Conflict|EADDRINUSE|Terminated|Killed|SyntaxError|Unhandled|409|EACCES|ENOSPC'
URL="http://127.0.0.1:$PORT/content/manifest"

# --- 1 writer: hai bản song song sẽ ghi đè state của nhau và làm mất event ---
if ! mkdir "$LOCK" 2>/dev/null; then
  pid=$(cat "$LOCK/pid" 2>/dev/null)
  if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
    echo "watcher: bản pid $pid đang chạy, không chạy chồng" >&2
    exit 0
  fi
  rm -rf "$LOCK"                      # pid chết -> lock stale
  mkdir "$LOCK" 2>/dev/null || { echo "watcher: không lấy được lock" >&2; exit 0; }
fi
echo $$ > "$LOCK/pid"
trap 'rm -rf "$LOCK"' EXIT INT TERM HUP

log_size() { if [ -f "$LOG" ]; then wc -c < "$LOG" | tr -d ' '; else echo 0; fi; }

read_num() { [ -f "$1" ] && tr -dc '0-9' < "$1" 2>/dev/null; }

OFF0=$(read_num "$OFF")
if [ -z "$OFF0" ]; then
  OFF0=$(log_size)                    # lần đầu: baseline, KHÔNG báo nội dung cũ
  echo "$OFF0" > "$OFF"
fi
FAILS=$(read_num "$HEALTH")
FAILS=${FAILS:-0}

while :; do
  SIZE=$(log_size)
  if [ "$SIZE" -lt "$OFF0" ]; then
    echo "watcher: log ngắn lại ($SIZE < $OFF0) — reset offset" >&2
    OFF0=0
  fi
  if [ "$SIZE" -gt "$OFF0" ]; then
    CHUNK=$(tail -c +$((OFF0 + 1)) "$LOG" | grep -E "$PATTERN")
    OFF0=$SIZE                        # lưu offset TRƯỚC khi exit để lần sau không báo lại
    echo "$OFF0" > "$OFF"
    if [ -n "$CHUNK" ]; then
      echo "EVENT log $(printf '%s\n' "$CHUNK" | wc -l | tr -d ' ') dòng khớp @ $(date '+%F %T')"
      printf '%s\n' "$CHUNK" | sed -E 's/bot[0-9]+:[A-Za-z0-9_-]+/bot<redacted>/g' | cut -c1-300
      exit 0
    fi
  fi

  CODE=$(curl -s -o /dev/null -m 5 -w '%{http_code}' "$URL" 2>/dev/null)
  [ -z "$CODE" ] && CODE=000
  if [ "$CODE" = 200 ]; then FAILS=0; else FAILS=$((FAILS + 1)); fi
  echo "$FAILS" > "$HEALTH"
  if [ "$FAILS" -ge 2 ]; then
    echo "EVENT health code=$CODE pid=$(lsof -ti :"$PORT" 2>/dev/null | head -1) @ $(date '+%F %T')"
    echo 0 > "$HEALTH"                # vẫn hỏng thì 2 lần poll nữa mới báo tiếp, không storm
    exit 0
  fi

  sleep "$POLL"
done
