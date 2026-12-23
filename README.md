# yoag_electron

yoag 데스크톱 앱의 껍데기입니다. 창을 만들고 `yoag_frontend`(React) 화면을 띄웁니다.
Electron 45 + TypeScript 7, 패키지 매니저는 bun입니다.

## 앱으로 쓰기

바탕화면의 `yoag` 아이콘(`release/yoag-win32-x64/yoag.exe`)을 누르면 앱이 백엔드를 켜고 화면을 엽니다.

- 백엔드는 `../yoag_backend`의 `.venv`로 실행합니다. 이미 켜져 있으면 그것을 쓰고, 그때는 앱을 꺼도 끄지 않습니다.
- 화면은 백엔드가 `yoag_frontend/dist`에서 내보냅니다.
- 창을 닫아도 앱과 백엔드는 시계 옆 아이콘으로 남습니다(맥북·아이패드용). 완전히 끄려면 아이콘을 오른쪽 클릭 → `yoag 완전히 끄기`.
- 앱의 대화 기록·언어 설정과 백엔드 기록은 `user-data/`에 있습니다(`backend.log`).

| 고친 것 | 반영하는 법 |
| --- | --- |
| 백엔드 | `yoag_backend`에서 `.venv/Scripts/python.exe scripts/release.py`, 그다음 앱의 `Обновить yoag` 버튼 |
| 화면 | `yoag_frontend`에서 `bun run build`, 그다음 앱의 `Обновить yoag` 버튼(또는 Ctrl+R) |
| Electron | 앱을 완전히 끄고 여기서 `bun run package`(켜 둔 채 만들려면 `bun run package release-new`, 끈 뒤 폴더를 바꿈) |

## 맥북·아이패드 (Tailscale)

```powershell
tailscale serve --bg --https=443 http://127.0.0.1:8000   # 한 번만. 끄기: tailscale serve --https=443 off
```

먼저 Tailscale 관리 페이지의 DNS에서 HTTPS Certificates를 켜야 합니다. 같은 Tailscale 계정의 기기에서 `https://<이 PC 이름>.<tailnet>.ts.net`(전체 이름)을 엽니다. 백엔드는 127.0.0.1만 듣고, `yoag_backend/.env`의 `YOAG_TAILSCALE_USER`와 같은 계정만 들여보냅니다(`yoag/core/access.py`).

## 실행 (개발)

터미널 3개에서 순서대로 켭니다.

1. 백엔드: `yoag_backend/README.md` 참고 (`http://127.0.0.1:8000`)
2. 프론트: `yoag_frontend`에서 `bun run dev` (`http://localhost:5173`)
3. Electron:

```powershell
$env:electron_config_cache = 'D:\config\electron-cache'  # 처음 한 번: 본체를 받을 때만 필요
bun install
bun run dev
```

| 명령 | 하는 일 |
| --- | --- |
| `bun run dev` | 빌드 후 앱 창 실행 |
| `bun run package` | Windows 앱 만들기(`release/`) |
| `bun run build` | 타입 검사 + `src/main.ts` → `dist/main.js` |
| `bun run typecheck` | 타입 검사만 |
| `bun run lint` | oxlint |

- React 코드를 고치면 창에 바로 반영됩니다. `src/main.ts`를 고치면 앱을 껐다 켜야 합니다.
- Electron 본체는 `bun install`이 아니라 **첫 실행 때** 내려받습니다.

## 구조

- `src/main.ts`: 창 생성, 새 창·외부 이동 차단, 닫기와 끄기.
- `src/backend.ts`: 백엔드를 켜고 끔, Tailscale 주소.
- `src/tray.ts`: 시계 옆 아이콘. `src/config.ts`: 주소와 폴더.
- `src/presence.ts`: 앱이 켜져 있는 동안 백엔드(`/api/app`)에 웹소켓을 연결해 둡니다. 앱이 모두 꺼지면 백엔드가 10초 뒤 AI 모델을 내립니다. 끊기면 2초마다 다시 연결합니다.

백엔드가 다른 컴퓨터에 있으면 주소를 환경 변수 `YOAG_BACKEND_URL`로 줍니다(기본 `http://127.0.0.1:8000`). 개발 모드의 화면은 자기 주소를 `yoag_frontend`가 정합니다.

## 단계

- [x] 1. 창에 기존 React 화면 표시 (창 버튼은 운영체제 기본 제목 표시줄 사용)
- [ ] 2. preload: 파일 선택(`window.yoag.pickFile`)
- [ ] 3. 창 크기 모드 3개 (내용 비율 1440:870)
- [x] 4. Windows 앱(백엔드 자동 실행)
- [x] 5. Tailscale 연결
- [ ] 6. 다른 기기에서 파일 업로드, 아이패드 터치 조작
