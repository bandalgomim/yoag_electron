import { app, clipboard, Menu, Tray } from 'electron'
import path from 'node:path'
import { tailscaleAddress } from './backend'
import { say } from './config'

let tray: Tray | null = null

/** The icon by the clock. The app lives there after its window is closed, so that the MacBook and
 *  the iPad can go on using the backend. */
export async function showTray(open: () => void, quit: () => void): Promise<void> {
  tray = new Tray(path.join(app.getAppPath(), 'assets', 'icon.ico'))
  tray.setToolTip('yoag')
  tray.on('click', open)
  const address = await tailscaleAddress()
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: say('Открыть yoag', 'yoag 열기'), click: open },
      address
        ? { label: say(`Скопировать адрес для MacBook и iPad: ${address}`, `맥북·아이패드 주소 복사: ${address}`), click: () => clipboard.writeText(address) }
        : { label: say('Tailscale не настроен', 'Tailscale 연결 없음'), enabled: false },
      { type: 'separator' },
      { label: say('Завершить yoag', 'yoag 완전히 끄기'), click: quit },
    ]),
  )
}

let told = false

/** Once per run: closing the window did not end the app. */
export function tellStillRunning(): void {
  if (told) return
  told = true
  tray?.displayBalloon({
    title: say('yoag продолжает работать', 'yoag는 계속 켜져 있습니다'),
    content: say('MacBook и iPad могут им пользоваться. Завершить: правый клик по значку у часов.', '맥북과 아이패드에서 쓸 수 있습니다. 끄려면 시계 옆 아이콘을 오른쪽 클릭하세요.'),
  })
}
