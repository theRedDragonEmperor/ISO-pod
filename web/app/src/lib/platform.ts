/** Platform & device detection helpers (iOS/iPadOS, Android, Windows, and standalone PWA). */

export function isIpadDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iPad/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export function isIphoneDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iPhone|iPod/i.test(navigator.userAgent);
}

export function isIosDevice(): boolean {
  return isIphoneDevice() || isIpadDevice();
}

export function isAndroidDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android/i.test(navigator.userAgent);
}

export function isWindowsDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const uaData = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData;
  if (uaData?.platform) return /win/i.test(uaData.platform);
  return /Windows|Win32|Win64/i.test(navigator.userAgent);
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true;
}

/** True for phone/tablet browsers that cannot install desktop Chrome/Firefox extensions. */
export function isMobileBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  if (isIosDevice()) return true;
  const uaData = (navigator as Navigator & { userAgentData?: { mobile?: boolean } }).userAgentData;
  if (typeof uaData?.mobile === 'boolean') return uaData.mobile;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}

/** True on phones (excludes iPad/tablets, which use the full tablet/desktop shell). */
export function isPhoneBrowser(): boolean {
  if (isIpadDevice()) return false;
  return isMobileBrowser();
}

/** Concise footer label for the active platform. */
export function getPlatformLabel(): string {
  if (isIosDevice()) return 'ISO pod iOS';
  if (isAndroidDevice()) return 'ISO pod Android';
  if (isWindowsDevice()) return 'ISO pod Windows';
  return 'ISO pod Web';
}
