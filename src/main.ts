import { app, BrowserWindow, dialog } from 'electron'
import { keepBackendInformed } from './presence'

/** The React dev server (yoag_frontend, `bun run dev`). The backend's CORS allows this origin. */
const DEV_URL = 'http://localhost:5173'

async function createWindow(): Promise<void> {
  const win = new BrowserWindow({
    // The design is 1440×870 without the window frame, so size the content, not the outer window.
    width: 1440,
    height: 870,
    useContentSize: true,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#ffffff',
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
    if (new URL(event.url).origin !== DEV_URL) event.preventDefault()
  })

  // The page has unsaved changes (its beforeunload said so). A browser asks by itself; Electron
  // would silently refuse to close, so ask here.
  win.webContents.on('will-prevent-unload', (event) => {
    const choice = dialog.showMessageBoxSync(win, {
      type: 'warning',
      message: 'Есть несохранённые изменения',
      detail: 'Если выйти, они пропадут.',
      buttons: ['Остаться', 'Выйти'],
      defaultId: 0,
      cancelId: 0,
    })
    if (choice === 1) event.preventDefault() // = let it close
  })

  try {
    await win.loadURL(DEV_URL)
  } catch (error) {
    if (win.isDestroyed()) return // closed while loading
    dialog.showErrorBox(
      'yoag 화면을 열 수 없습니다',
      `${DEV_URL} 에 연결하지 못했습니다.\nyoag_frontend에서 "bun run dev"를 먼저 실행하세요.\n\n${String(error)}`,
    )
    app.quit()
  }
}

app.on('window-all-closed', () => {
  // On macOS apps stay in the Dock after their last window closes.
  if (process.platform !== 'darwin') app.quit()
})

void app.whenReady().then(async () => {
  keepBackendInformed()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) void createWindow()
  })
  await createWindow()
})
