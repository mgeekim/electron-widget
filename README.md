# ElectronWidget

Windows 11용 테스트 위젯을 Electron으로 구현한 프로젝트입니다. **실제 UI를 띄워
값을 주고받고 특정 동작을 수행하는 것이 가능한지**를 검증하기 위한 간단한 테스트
동작들을 담고 있습니다.

---

## 목적

- Electron으로 실제 데스크톱 위젯 창을 띄우고, UI ↔ 시스템 간 동작이 되는지 확인
- 렌더러(웹) ↔ 메인(Node) 프로세스 간 값 전달(IPC)이 실제로 동작하는지 검증
- 하나의 코드베이스로 **Windows / Linux 실행 파일을 빌드·배포**할 수 있는지 확인
- WSL2(WSLg) 개발 환경과 Windows 네이티브 실행을 모두 지원

---

## 구현 내용 (테스트 동작)

위젯 UI에 4가지 테스트 동작이 들어 있습니다.

| 동작 | 설명 | 검증 포인트 |
|------|------|-------------|
| **입력값 → 결과** | 텍스트를 입력하면 메인 프로세스가 가공(대문자/역순/길이 등)해 반환 | 렌더러↔메인 **IPC 왕복** |
| **시스템 정보 조회** | CPU/메모리/OS/Electron·Node 버전 표시 | 메인 프로세스에서 Node `os` 모듈 사용 |
| **알림 · 클립보드** | OS 알림 띄우기, 클립보드 읽기/쓰기 | OS 연동 동작 |
| **위젯형 창 동작** | frameless 창, 상단바 드래그 이동, 항상 위(always-on-top) 토글, 시스템 트레이 | 위젯 특유의 창 제어 |

### 아키텍처 (보안 기본값 준수)

```
렌더러(index.html/renderer.js)
        │  window.widgetAPI.*  (contextBridge로 노출된 안전한 API만)
        ▼
preload.js  ──ipcRenderer.invoke──►  main.js (ipcMain.handle)
                                         │
                                         ├─ os 모듈 (시스템 정보)
                                         ├─ clipboard / Notification (OS 연동)
                                         └─ BrowserWindow / Tray (창 제어)
```

- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` — 렌더러에서
  Node에 직접 접근하지 않고 `preload.js`가 노출한 `widgetAPI`만 사용
- `app.setAppUserModelId(...)` — Windows 11 토스트 알림이 앱 이름으로 뜨도록 설정
- 시스템 트레이 아이콘은 별도 에셋 없이 코드 내 data URL(`nativeImage`)로 생성

---

## 기술 스택

- **Electron 33** (Chromium 130 기반)
- **electron-builder 25** — 패키징/배포본 생성
- 순수 JavaScript + HTML/CSS (프레임워크·번들러 없음, **네이티브 모듈 없음**)

---

## 프로젝트 구조

```
electron-widget/
├─ package.json                  # 의존성, 실행/빌드 스크립트, electron-builder 설정
├─ .github/workflows/release.yml # v* 태그 push 시 멀티 OS 빌드 → GitHub Release
├─ build/
│  └─ icon.png                   # 앱/트레이 아이콘 (512×512)
└─ src/
   ├─ main.js                    # 메인 프로세스: 창/트레이/IPC/알림
   ├─ preload.js                 # contextBridge로 widgetAPI 노출
   ├─ index.html                 # 위젯 UI
   ├─ renderer.js                # UI 이벤트 → widgetAPI 호출
   ├─ styles.css                 # 위젯 스타일 (드래그 영역, 번들 폰트)
   └─ fonts/
      ├─ PretendardVariable.woff2 # 번들 한글 폰트 (OFL)
      └─ LICENSE.txt              # 폰트 라이선스
```

---

## 실행 방법 (개발)

```bash
npm install
```

- **WSL2(WSLg)에서 바로 실행**
  ```bash
  npm run start:wsl     # electron . --no-sandbox (WSLg의 sandbox 권한 이슈 회피)
  ```
- **Windows 네이티브에서 실행**
  ```bash
  npm start             # electron .
  ```

> WSLg 환경에서는 GPU가 소프트웨어 렌더링으로 폴백된다는 경고가 뜰 수 있으나 정상
> 동작입니다.

---

## 로컬 빌드

```bash
npm run dist          # 현재 OS용 배포본
npm run dist:win      # Windows: NSIS 설치본(.exe) + 포터블(.exe)
npm run dist:linux    # Linux: .deb
```

산출물은 `dist/`에 생성됩니다.
- Windows: `ElectronWidget Setup <ver>.exe`(설치본), `ElectronWidget <ver>.exe`(포터블)
- Linux: `electron-widget_<ver>_amd64.deb`

> `.deb` 빌드에는 `dpkg`, `fakeroot`가 필요합니다(대부분의 리눅스/WSL에 기본 포함,
> GitHub Actions `ubuntu-latest`에도 포함).

---

## 지원 OS

| 플랫폼 | 지원 범위 | 산출물 |
|--------|-----------|--------|
| **Windows** | Windows 10, Windows 11 (**21H2·22H2·23H2·24H2 등 모든 빌드**), x64 | NSIS 설치본 + 포터블 exe |
| **Ubuntu / Debian 계열** | **Ubuntu 20.04 / 22.04 / 24.04** (glibc 2.31+) | `.deb` |

- **하나의 Windows x64 빌드**가 Win10 + 모든 Win11 빌드에서 동일하게 동작합니다.
  특정 Windows 11 빌드에 종속되지 않습니다.
- **하나의 `.deb`** 가 Ubuntu 20.04/22.04/24.04에서 동작합니다.

### 지원하지 않는 환경

- Windows 7 / 8 / 8.1 — Electron 23부터 지원 종료
- **Ubuntu 18.04 이하** — 아래 "구 OS 지원 논의" 참고
- Windows ARM64 / 32비트(ia32), 리눅스 non-amd64 — 별도 타깃 빌드가 필요(현재 미구성)

---

## 구 OS 지원 논의

"동일한 산출물 하나로 Ubuntu 18.04~24.04, Windows 10~11을 모두 지원할 수 있는가?"를
검토한 내용입니다.

### 핵심 결론

- **Windows**: Electron 33이 Windows 10 이상을 지원하므로 x64 빌드 하나로 Win10 +
  모든 Win11 빌드를 커버 → 추가 작업 불필요.
- **Ubuntu**: Electron(Chromium) 바이너리가 시스템 **glibc**에 링크되며, Electron 33은
  **glibc ≥ 2.31 (= Ubuntu 20.04)** 를 요구합니다.
  - ✅ Ubuntu 20.04 / 22.04 / 24.04 → 지원
  - ❌ **Ubuntu 18.04 (glibc 2.27)** → 최신 Electron으로는 실행 불가

### Ubuntu 18.04까지 지원하려면?

- Electron을 구버전(예: v22)으로 낮춰야 합니다.
- 트레이드오프: Chromium이 오래되고 **보안 업데이트를 받을 수 없게** 됩니다.
- 이 프로젝트는 **Ubuntu 20.04+** 를 하한선으로 선택했습니다(최신 Electron 유지).

### `.deb` 배포 시 주의 — Ubuntu 24.04의 t64 전환

- 24.04는 일부 라이브러리 패키지 이름이 바뀌었습니다(`libgtk-3-0` → `libgtk-3-0t64`,
  이른바 time_t 64비트 전환).
- electron-builder가 생성한 `.deb`의 `Depends`는 클래식 이름 기준이라, 24.04에서
  `dpkg -i` 시 의존성 경고가 날 수 있습니다. 이때는 아래로 자동 해결됩니다.
  ```bash
  sudo apt install ./electron-widget_<ver>_amd64.deb   # 의존성 자동 설치(권장)
  # 또는
  sudo dpkg -i *.deb && sudo apt-get install -f
  ```

---

## 구 OS 지원이 가능한 이유

빌드 러너 OS(예: `ubuntu-latest` = 24.04)보다 낮은 버전(20.04)에서도 실행되는 이유:

1. **네이티브 모듈이 없음** — 이 앱은 순수 JS와 Electron 내장 모듈만 사용합니다.
   빌드 시 C/C++ 네이티브 애드온을 **컴파일하지 않으므로**, 결과물이 빌드 머신의
   glibc/라이브러리에 링크되지 않습니다.
2. **런타임 하한선은 Electron 바이너리가 결정** — 배포본에는 electron-builder가
   내려받은 **Electron 프리빌트 바이너리**가 그대로 들어갑니다. 따라서 실행 가능한
   최소 OS는 "빌드한 러너"가 아니라 **Electron 33 자체의 요구사항(glibc 2.31 /
   Ubuntu 20.04)** 입니다.
3. **glibc 하위 호환성** — glibc는 하위 호환이라 "낮은 버전 기준 바이너리 → 높은
   버전에서 실행"은 되지만 그 반대는 안 됩니다. Electron 바이너리가 2.31 기준으로
   빌드돼 있으므로 20.04 이상에서 모두 동작합니다.

> 결론: 네이티브 모듈이 없기 때문에 **CI 러너를 `ubuntu-20.04`로 고정할 필요가 없고**
> (해당 호스티드 러너는 이미 제거됨), `ubuntu-latest`에서 빌드해도 산출물은 Ubuntu
> 20.04+에서 동작합니다.

---

## 한글 표시 문제 해결 (구현 노트)

Windows/WSL에서 한글이 □(네모, tofu)로 깨지던 문제를 다음 순서로 해결했습니다.

1. **인코딩 확인** — 소스는 모두 UTF-8이고 `<meta charset="UTF-8">`도 정상 → 인코딩이
   아니라 **폰트 글리프 문제**로 판정.
2. **번들 폰트 적용** — WSL에는 한글 폰트가 하나도 없어, 시스템 폰트에 의존하지 않도록
   **Pretendard(OFL) 폰트를 앱에 번들**하고 `@font-face`로 로드. → 이제 어떤 환경에서도
   한글이 정상 표시되며 별도 폰트 설치가 필요 없음.
3. **폼 요소 폰트 상속** — `<button>`, `<input>`은 기본적으로 `body`의 `font-family`를
   상속하지 않아 버튼/입력창의 한글만 깨졌음 → `font-family: inherit`로 해결.
4. **이모지 제거** — 컬러 이모지(🧪 📌 등)는 별도 이모지 폰트가 필요하고 WSL에 없어서
   깨졌음 → UI 아이콘을 **폰트에 의존하지 않는 인라인 SVG**로 교체.

---

## GitHub Actions 릴리즈 빌드 (Git 워크플로우)

`v*` 형식의 **태그를 push할 때만** 빌드가 실행되어, 각 OS의 실행 파일을 GitHub
Release에 자동 첨부합니다. (`.github/workflows/release.yml`)

### 동작 방식

- **트리거**: `v*` 태그 push (예: `v0.1.0`)
- **매트릭스 빌드**: `ubuntu-latest`(Linux `.deb`)와 `windows-latest`(Windows `.exe`)를
  각각 **네이티브 러너**에서 빌드
- **단계**: checkout → Node 20 설치 → `npm ci` → `npm run dist` →
  `softprops/action-gh-release`로 `dist/*.exe`, `dist/*.deb`를 해당 태그 Release에 첨부
- **권한**: 워크플로우에 `permissions: contents: write`를 지정하고 자동 제공되는
  `GITHUB_TOKEN`을 사용 → **별도 시크릿 설정 불필요**

### 릴리즈(빌드) 하는 법

```bash
# 1) package.json의 version을 올린다 (예: 0.1.0 → 0.1.1)
# 2) 커밋 후 버전 태그를 push
git tag v0.1.1
git push origin v0.1.1
```

- 진행 상황: 저장소 **Actions** 탭
- 결과물: **Releases** 페이지의 해당 태그
- Release 첨부 단계에서 권한 오류가 나면 **Settings → Actions → General → Workflow
  permissions**에서 **"Read and write permissions"** 를 선택

---

## 라이선스

- 애플리케이션: MIT
- 번들 폰트 **Pretendard**: SIL Open Font License 1.1 (`src/fonts/LICENSE.txt`)
