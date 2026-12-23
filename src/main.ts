import { app, BrowserWindow, dialog } from 'electron'
import { isWorking, startBackend, stopBackend, unloadModels } from './backend'
import { PACKAGED, PAGE_URL, USER_DATA, say } from './config'
import { keepBackendInformed } from './presence'
import { showTray, tellStillRunning } from './tray'

let window: BrowserWindow | null = null
let quitting = false

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    // The design is 1440×870 without the window frame, so size the content, not the outer window.
    width: 1440,
    height: 870,
    useContentSize: true,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#d2d2d2',
    webPreferences: {
      // Electron's defaults, written out: the page must never reach Node directly.
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })
  win.once('ready-to-show', () => win.show())

  // The window shows our app only: no pop-ups, no leaving for another site.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (event) => {
    if (new URL(event.url).origin !== PAGE_URL) event.preventDefault()
  })

  // Packaged: closing only hides the window (tray.ts). The page stays, unsaved changes too.
  win.on('close', (event) => {
    if (!PACKAGED || quitting) return
    event.preventDefault()
    win.hide()
    unloadModels()
    tellStillRunning()
  })

  // The page has unsaved changes (its beforeunload said so). A browser asks by itself; Electron
  // would silently refuse to close, so ask here.
  win.webContents.on('will-prevent-unload', (event) => {
    const choice = dialog.showMessageBoxSync(win, {
      type: 'warning',
      message: say('Есть несохранённые изменения', '저장하지 않은 내용이 있습니다'),
      detail: say('Если выйти, они пропадут.', '끄면 사라집니다.'),
      buttons: [say('Остаться', '돌아가기'), say('Выйти', '끄기')],
      defaultId: 0,
      cancelId: 0,
    })
    if (choice === 1) event.preventDefault() // = let it close
    else quitting = false
  })
  return win
}

function openWindow(): void {
  if (!window || window.isDestroyed()) return
  if (window.isMinimized()) window.restore()
  window.show()
  window.focus()
}

async function quit(): Promise<void> {
  if (await isWorking()) {
    const { response } = await dialog.showMessageBox({
      type: 'warning',
      message: say('Идёт расшифровка или анализ', '전사나 분석이 진행 중입니다'),
      detail: say('Если завершить, работа прервётся.', '끄면 작업이 중단됩니다.'),
      buttons: [say('Продолжить работу', '계속하기'), say('Завершить', '끄기')],
      defaultId: 0,
      cancelId: 0,
    })
    if (response !== 1) return
  }
  quitting = true
  if (window && !window.isDestroyed()) openWindow() // a question about unsaved changes needs it
  app.quit()
}

const SPLASH = `data:text/html;charset=utf-8,${encodeURIComponent(
  '<title>yoag</title><body style="margin:0;height:100vh;display:grid;place-items:center;background:#d2d2d2;font:600 22px Segoe UI,sans-serif;color:#555">yoag…',
)}`

async function start(): Promise<void> {
  window = createWindow()
  try {
    if (PACKAGED) {
      await window.loadURL(SPLASH)
      await startBackend()
      void showTray(openWindow, () => void quit())
    }
    keepBackendInformed()
    if (!window.isDestroyed()) await window.loadURL(PAGE_URL)
  } catch (error) {
    if (quitting || window.isDestroyed()) return // closed while loading
    dialog.showErrorBox(
      say('Не удалось открыть yoag', 'yoag 화면을 열 수 없습니다'),
      PACKAGED ? String(error) : `${PAGE_URL} 에 연결하지 못했습니다.\nyoag_frontend에서 "bun run dev"를 먼저 실행하세요.\n\n${String(error)}`,
    )
    quitting = true
    app.quit()
  }
}

app.on('window-all-closed', () => app.quit())

// Every way out ends here: stop the backend we started, then really end.
app.on('will-quit', (event) => {
  event.preventDefault()
  void stopBackend().finally(() => app.exit())
})

if (PACKAGED) app.setPath('userData', USER_DATA)
if (PACKAGED && !app.requestSingleInstanceLock()) {
  app.exit() // it is running already: that one shows its window
} else {
  app.on('second-instance', openWindow)
  void app.whenReady().then(start)
}
