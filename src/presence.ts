/** Tell the backend that this app is running, so it can unload the AI models once no app is left.
 *
 *  The open WebSocket is the message: when this process ends in any way, the system closes it.
 *  It lives in the main process, not in the page, so a reload of the page does not break it.
 *  The backend's side is `yoag_backend/src/yoag/features/system/presence.py`. */

/** Where the backend runs. On another computer: its Tailscale address. */
const BACKEND_URL = process.env.YOAG_BACKEND_URL || 'http://127.0.0.1:8000'

const SPEAK_MS = 5_000 // the backend takes 20 s of silence for "gone"
const SILENCE_MS = 15_000 // no answer for this long: the connection is dead (sleep, lost network)
const RETRY_MS = 2_000

export function keepBackendInformed(): void {
  const url = new URL('/api/app', BACKEND_URL)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  connect(url)
}

function connect(url: URL): void {
  const socket = new WebSocket(url)
  let heardAt = Date.now()
  let over = false

  const speak = () => {
    // Also covers a connection that never opens. A dead one may not report its end for minutes,
    // so do not wait for its close event.
    if (Date.now() - heardAt > SILENCE_MS) again()
    else if (socket.readyState === WebSocket.OPEN) socket.send('here')
  }
  const timer = setInterval(speak, SPEAK_MS)

  const again = () => {
    if (over) return
    over = true
    clearInterval(timer)
    socket.close()
    setTimeout(() => connect(url), RETRY_MS)
  }

  socket.addEventListener('open', speak)
  socket.addEventListener('message', () => {
    heardAt = Date.now()
  })
  socket.addEventListener('close', again)
  socket.addEventListener('error', again) // the backend is off: keep trying
}
