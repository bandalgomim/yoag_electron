import { execFile, spawn, type ChildProcess } from 'node:child_process'
import { createWriteStream, existsSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { BACKEND_DIR, BACKEND_URL, USER_DATA, say } from './config'

const START_MS = 120_000 // the first start after a reboot reads much from the disk
const STOP_MS = 20_000

export const LOG_FILE = path.join(USER_DATA, 'backend.log')

/** The backend this app started; null when it was running already (then it is not ours to end). */
let ours: ChildProcess | null = null

async function get(route: string, timeout = 2_000): Promise<unknown> {
  const response = await fetch(BACKEND_URL + route, { signal: AbortSignal.timeout(timeout) })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.json()
}

async function answers(): Promise<boolean> {
  try {
    return Array.isArray(((await get('/api/models')) as { models?: unknown }).models)
  } catch {
    return false
  }
}

/** Start the backend unless one is running, and wait until it answers. */
export async function startBackend(): Promise<void> {
  if (await answers()) return
  const python = path.join(BACKEND_DIR, '.venv', 'Scripts', 'python.exe')
  if (!existsSync(python)) throw new Error(say(`Не найден: ${python}`, `파일이 없습니다: ${python}`))
  mkdirSync(USER_DATA, { recursive: true })
  const log = createWriteStream(LOG_FILE) // of this run only
  // stdin stays open while we live; its end tells the backend to stop (yoag/main.py)
  const child = spawn(python, ['-X', 'utf8', '-m', 'yoag.main', '--with-parent'], {
    cwd: BACKEND_DIR,
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
  })
  child.stdout.pipe(log, { end: false })
  child.stderr.pipe(log, { end: false })
  let failed: string | null = null
  child.once('error', (error) => (failed = String(error)))
  child.once('exit', (code) => {
    failed ??= `exit ${code}`
    if (ours === child) ours = null
  })
  ours = child
  const until = Date.now() + START_MS
  while (!(await answers())) {
    if (failed !== null || Date.now() > until) {
      throw new Error(say(`Бэкенд не запустился (${failed ?? 'timeout'}). Журнал: ${LOG_FILE}`, `백엔드가 켜지지 않았습니다(${failed ?? 'timeout'}). 기록: ${LOG_FILE}`))
    }
    await new Promise((done) => setTimeout(done, 300))
  }
}

export async function stopBackend(): Promise<void> {
  const child = ours
  if (!child) return
  const ended = new Promise<void>((done) => child.once('exit', () => done()))
  child.stdin?.end()
  const late = setTimeout(() => {
    // it did not end by itself: this process and what it started, nothing else
    execFile('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true })
  }, STOP_MS)
  await ended
  clearTimeout(late)
}

/** Transcribing or analysing right now? Only asked when our backend would end with the app. */
export async function isWorking(): Promise<boolean> {
  if (!ours) return false
  try {
    const { models } = (await get('/api/models')) as { models: { busy: boolean }[] }
    const { recordings } = (await get('/api/overview')) as { recordings: { analyzing: number | null }[] }
    return models.some((m) => m.busy) || recordings.some((r) => r.analyzing !== null)
  } catch {
    return false
  }
}

/** The window is closed: give the speech model's memory back, unless it is working (409). */
export function unloadModels(): void {
  void fetch(`${BACKEND_URL}/api/models/stt`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ loaded: false }),
  }).catch(() => {})
}

/** Address for the owner's other devices, or null when `tailscale serve` does not pass to us. */
export function tailscaleAddress(): Promise<string | null> {
  const program = 'C:\\Program Files\\Tailscale\\tailscale.exe'
  return new Promise((done) => {
    execFile(program, ['serve', 'status', '--json'], { windowsHide: true, timeout: 5_000 }, (error, out) => {
      try {
        if (error) return done(null)
        const web = (JSON.parse(out) as { Web?: Record<string, { Handlers?: Record<string, { Proxy?: string }> }> }).Web ?? {}
        const port = new URL(BACKEND_URL).port
        const ours = Object.entries(web).filter(([, site]) => site.Handlers?.['/']?.Proxy?.endsWith(`:${port}`))
        const found = ours.find(([name]) => name.endsWith(':443')) ?? ours[0] // https first
        if (!found) return done(null)
        const [host = '', at] = found[0].split(':')
        done(at === '443' ? `https://${host}` : at === '80' ? `http://${host}` : `http://${host}:${at}`)
      } catch {
        done(null)
      }
    })
  })
}
