'use strict';

const api = window.widgetAPI;
const $ = (id) => document.getElementById(id);

function setStatus(msg) {
  $('status').textContent = msg;
}

// 1. 입력값 → 결과
async function runEcho() {
  const text = $('echo-input').value;
  try {
    const res = await api.echo(text);
    $('echo-result').textContent = JSON.stringify(res, null, 2);
    setStatus('echo 완료');
  } catch (err) {
    $('echo-result').textContent = '오류: ' + err.message;
    setStatus('echo 실패');
  }
}

$('btn-echo').addEventListener('click', runEcho);
$('echo-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') runEcho();
});

// 2. 시스템 정보
$('btn-sysinfo').addEventListener('click', async () => {
  try {
    const info = await api.systemInfo();
    const lines = [
      `OS       : ${info.osType} ${info.osRelease} (${info.platform}/${info.arch})`,
      `Host     : ${info.hostname}`,
      `CPU      : ${info.cpuModel}`,
      `Cores    : ${info.cpuCount}`,
      `Memory   : ${info.freeMemGB} / ${info.totalMemGB} GB (free/total)`,
      `Uptime   : ${info.uptimeMin} min`,
      `Electron : ${info.electron}  |  Node ${info.node}  |  Chrome ${info.chrome}`,
    ];
    $('sysinfo-result').textContent = lines.join('\n');
    setStatus('시스템 정보 조회 완료');
  } catch (err) {
    $('sysinfo-result').textContent = '오류: ' + err.message;
    setStatus('시스템 정보 실패');
  }
});

// 3. 알림
$('btn-notify').addEventListener('click', async () => {
  try {
    const res = await api.notify('ElectronWidget', '테스트 알림이 도착했습니다.');
    setStatus(res.supported ? '알림 전송됨' : '알림 미지원 환경');
    if (!res.supported) {
      $('clip-result').textContent = '이 환경에서는 알림이 지원되지 않습니다.';
    }
  } catch (err) {
    setStatus('알림 실패: ' + err.message);
  }
});

// 3. 클립보드 쓰기
$('btn-clip-write').addEventListener('click', async () => {
  const text = $('echo-input').value || 'ElectronWidget 클립보드 테스트';
  try {
    await api.clipboardWrite(text);
    $('clip-result').textContent = '클립보드에 복사됨:\n' + text;
    setStatus('클립보드 복사 완료');
  } catch (err) {
    setStatus('클립보드 쓰기 실패: ' + err.message);
  }
});

// 3. 클립보드 읽기
$('btn-clip-read').addEventListener('click', async () => {
  try {
    const text = await api.clipboardRead();
    $('clip-result').textContent = '클립보드 내용:\n' + (text || '(비어 있음)');
    setStatus('클립보드 읽기 완료');
  } catch (err) {
    setStatus('클립보드 읽기 실패: ' + err.message);
  }
});

// 항상 위 토글
$('btn-top').addEventListener('click', async () => {
  try {
    const on = await api.toggleAlwaysOnTop();
    $('btn-top').classList.toggle('active', on);
    setStatus('항상 위: ' + (on ? '켜짐' : '꺼짐'));
  } catch (err) {
    setStatus('토글 실패: ' + err.message);
  }
});
$('btn-top').classList.add('active'); // 초기값 alwaysOnTop:true

// 테마 토글 (Catppuccin Mocha=다크 / Latte=라이트), 선택은 localStorage에 저장
const THEME_KEY = 'widget-theme';
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
}
applyTheme(localStorage.getItem(THEME_KEY) || 'dark');

$('btn-theme').addEventListener('click', () => {
  const next =
    document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  applyTheme(next);
  localStorage.setItem(THEME_KEY, next);
  setStatus('테마: ' + (next === 'light' ? 'Latte (라이트)' : 'Mocha (다크)'));
});

// 종료
$('btn-quit').addEventListener('click', () => api.quit());
