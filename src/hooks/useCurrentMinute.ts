import { useSyncExternalStore } from 'react';

const MINUTE_MS = 60_000;

const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;

function getCurrentMinute() {
  return Math.floor(Date.now() / MINUTE_MS) * MINUTE_MS;
}

function notify() {
  listeners.forEach((listener) => listener());
}

function scheduleNextMinute() {
  timer = setTimeout(
    () => {
      notify();
      scheduleNextMinute();
    },
    MINUTE_MS - (Date.now() % MINUTE_MS),
  );
}

// 목록의 행마다 타이머가 생기지 않도록 구독자 전체가 타이머 하나를 공유
function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    scheduleNextMinute();
    // 백그라운드 탭에서는 타이머가 늦어지므로 돌아왔을 때 바로 갱신
    document.addEventListener('visibilitychange', notify);
  }
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', notify);
  };
}

/** 현재 시각(ms, 분 단위로 내림). 분이 바뀔 때마다 다시 렌더링하므로 시각으로 판정하는 표시에 사용 */
function useCurrentMinute() {
  return useSyncExternalStore(subscribe, getCurrentMinute, getCurrentMinute);
}

export { useCurrentMinute };
