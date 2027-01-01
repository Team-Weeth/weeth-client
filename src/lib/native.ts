interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
}

/** Capacitor 네이티브 셸(앱) 안에서 실행 중인지. 웹·SSR에서는 false */
function isNativeApp(): boolean {
  if (typeof window === 'undefined') return false;
  const capacitor = (window as Window & { Capacitor?: CapacitorGlobal }).Capacitor;
  return capacitor?.isNativePlatform?.() === true;
}

export { isNativeApp };
