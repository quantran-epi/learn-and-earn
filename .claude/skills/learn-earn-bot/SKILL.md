---
name: learn-earn-bot
description: Chạy/kiểm tra/khôi phục bot learn-and-earn — server local (cổng 8787) + Tailscale Funnel. Dùng khi cần start, health check, restart, xem log, hoặc chạy lại watcher.
---

# learn-earn-bot

Bot = `node scripts/local-server.mjs` (API app + bot Telegram admin qua long polling), nghe
`127.0.0.1:8787`. Tailscale Funnel proxy HTTPS → cổng đó. Funnel đã bật thì `start.sh` giữ nguyên.
Watchdog `/Users/tranducquan/Working/Personal/.claude/skills/coordinator-tele/bots-watchdog.sh`
tự restart mỗi 60s — kiểm tra nó sống trước khi restart tay (tránh 2 server tranh cổng).

> Bash tool chạy mỗi lệnh trong shell riêng. Dùng đường dẫn tuyệt đối, khai báo lại biến
> trong cùng lệnh nếu cần.

## Health

```sh
lsof -ti :8787 | head -1                      # pid server
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8787/content/manifest   # 200 = sống
tailscale funnel status | grep -E "127.0.0.1:(8901|8787)"                          # funnel trỏ đúng
# 8901 = proxy tĩnh (đúng khi proxy sống: forward POST xuống 8787 + phục vụ docs/, index.html).
# Chỉ thấy 8787 khi KHÔNG có proxy — khi đó file tĩnh 404 hàng loạt.
curl -s -o /dev/null -w '%{http_code}\n' https://quans-mac-mini.tailcf66a2.ts.net/content/manifest  # 200 = ra ngoài được
pgrep -fl 'bots-watchdog.sh'                  # watchdog còn sống?
```

`/` và `/health` trả 404 — bình thường. Chỉ `/content/manifest`, `/content/<grade>:<subject>`,
và POST `/`, `/ask`, `/exam` tồn tại.

## Start

```sh
cd /Users/tranducquan/Working/Personal/learn-and-earn && nohup sh scripts/start.sh >>/tmp/learn-earn-bot.log 2>&1 &
sleep 6; lsof -ti :8787; tail -3 /tmp/learn-earn-bot.log
```

Kỳ vọng log:
```text
Tunnel: https://quans-mac-mini.tailcf66a2.ts.net
Bot admin đang chạy bằng long polling...
Local server sẵn sàng: http://localhost:8787
```

`start.sh` tự bật Funnel (`tailscale funnel --bg --yes 8787`) nếu chưa có. Pid + funnel URL ở
trên là thứ cần báo lại.

## Restart

Watchdog sống → nó tự bật lại sau ≤60s, chỉ cần `kill <pid>`. Restart tay:

```sh
pkill -f 'scripts/local-server.mjs'; sleep 2
cd /Users/tranducquan/Working/Personal/learn-and-earn && nohup sh scripts/start.sh >>/tmp/learn-earn-bot.log 2>&1 &
sleep 6; lsof -ti :8787
```

Không bật Funnel tay nếu `tailscale funnel status` đã trỏ `127.0.0.1:8787`.

## Log

```sh
tail -20 /tmp/learn-earn-bot.log      # stdout server + bot
tail -20 /tmp/bots-watchdog.log       # restart/sự cố watchdog (chỉ ghi khi trạng thái đổi)
tail -5 /tmp/watchdog-cleanup.log
```

Log có token bot trong URL Telegram — không dán nguyên vào chat/gửi đi:
`sanitize` = `sed -E 's/bot[0-9]+:[A-Za-z0-9_-]+/bot<redacted>/g'`.

### `Poll lỗi: fetch failed`

Bot vẫn trả lời 200 nhưng long polling Telegram hỏng → admin không nhận/nhận lệnh qua bot.
Kiểm tra:

```sh
cd /Users/tranducquan/Working/Personal/learn-and-earn && set -a && . scripts/.env && set +a && \
  curl -s -m 20 "https://api.telegram.org/bot${BOT_TOKEN}/getMe" | head -c 120
curl -s -m 20 -o /dev/null -w 'getUpdates=%{http_code} %{time_total}s\n' \
  "https://api.telegram.org/bot${BOT_TOKEN}/getUpdates?timeout=1"
```

`getMe` ok nhưng `fetch failed` trong log = mạng transient hoặc DNS lúc khởi động. Loop tự retry
3s nên thường tự khỏi; xác nhận bằng cách so số dòng `Poll lỗi` theo thời gian — nếu đứng yên
(3 dòng, không tăng) thì bot đã hồi phục. Nếu tăng liên tục: `/etc/hosts` chặn api.telegram.org,
VPN/proxy sai, hoặc token bị thu hồi (revoke) → tạo token mới trong `.env` rồi restart.

Dấu hiệu phân biệt:

- **Burst rồi dừng** (vài dòng cùng phút, mtime log đứng yên sau đó) = mạng chập chờn, tự khỏi.
  Đây là ca thường gặp nhất. Đừng restart, đừng đổi token.
- **Tăng đều mãi** (mtime log nhích mỗi 3s) = token revoke, chặn DNS, hoặc proxy hỏng → mới sửa.
- **`Conflict: ... other getUpdates request`** = có process thứ hai cùng token, hoặc ai đó vừa
  gọi `getUpdates` bằng tay (xem dưới).

`data.json` mtime **không** dùng để kết luận bot Telegram sống — file chỉ ghi khi user thao tác
trong app. Bot poll hỏng mà app vẫn được phục vụ là chuyện bình thường: API HTTP và long polling
Telegram là hai đường độc lập.

### ⚠️ Đừng gọi `getUpdates` khi bot đang chạy

Bot giữ long poll trên cùng token. Gọi `curl .../getUpdates` từ ngoài sẽ **đá văng** long poll
của bot và log ra:

```text
Poll lỗi: Conflict: terminated by other getUpdates request; make sure that only one bot instance is running
```

Đây là *bạn* gây ra, không phải bot trùng. Kiểm tra token bằng `getMe` (vô hại), **không** dùng
`getUpdates`. Gặp `Conflict` mà không ai vừa test → mới đi tìm instance thứ hai:

```sh
ps -eo pid,ppid,etime,command | grep -F 'local-server.mjs' | grep -v grep
```

Chỉ được 1 dòng. Hai dòng = kill bản cũ, giữ bản mới nhất.

## Watcher

Watcher phải chạy nền. Không dùng loại tự hết hạn phải arm lại tay (mỗi lần hết hạn tốn 1
lượt LLM dù im lặng). Thay bằng
`scripts/watch-bot.sh`: vòng lặp vô hạn, im lặng = 0 token, in **1 dòng rồi exit** khi có
event thật. Exit là bình thường — chạy lại ngay.

```sh
cd /Users/tranducquan/Working/Personal/learn-and-earn
nohup sh scripts/watch-bot.sh >>/tmp/learn-earn-watch.log 2>&1 &
```

Hoặc bằng tool: `Bash(command: "sh scripts/watch-bot.sh", run_in_background: true)` — harness
báo khi nó exit (có event), session chạy lại.
Script bắt:

- dòng log khớp `Conflict|EADDRINUSE|Terminated|Killed|SyntaxError|Unhandled|409|EACCES|ENOSPC`
  kể từ **offset đã lưu** — không báo lại dòng cũ sau re-arm; log bị xoay/cắt ngắn thì reset
  offset. **Không** bắt `fetch failed` / `Poll lỗi` (báo động giả).
- `/content/manifest` fail 2 lần liên tiếp (poll 10s).

State: `/tmp/learn-earn-watch.{offset,health,lock}`. Lock 1-writer: có bản sống rồi thì bản thứ
hai thoát im lặng; pid chết thì lock tự bị chiếm lại.

```sh
pgrep -fl 'watch-bot.sh'                     # watcher còn sống? (0 dòng = cần chạy lại)
tail -20 /tmp/learn-earn-watch.log           # đã báo event gì
```
