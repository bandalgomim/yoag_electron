import { app } from 'electron'
import path from 'node:path'

/** The packaged app runs the backend and shows the page the backend serves. In development
 *  (`bun run dev`) both the backend and the Vite dev server are started by hand. */
export const PACKAGED = app.isPackaged

/** Where the backend runs. */
export const BACKEND_URL = process.env.YOAG_BACKEND_URL || 'http://127.0.0.1:8000'

export const PAGE_URL = PACKAGED ? BACKEND_URL : 'http://localhost:5173'

/** yoag_electron: the app is in yoag_electron/release/yoag-win32-x64/yoag.exe. */
const ROOT = path.resolve(path.dirname(process.execPath), '..', '..')

export const BACKEND_DIR = process.env.YOAG_BACKEND_DIR || path.resolve(ROOT, '..', 'yoag_backend')

/** Chats, language and logs of the packaged app; apart from the development app's. */
export const USER_DATA = path.join(ROOT, 'user-data')

const korean = () => app.getLocale().startsWith('ko')

/** The page has its own language switch; the few words outside it follow Windows. */
export const say = (ru: string, ko: string) => (korean() ? ko : ru)
