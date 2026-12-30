import { canUseQuickShareLan } from './quickShareService';
import type { QrDevice } from './quickShareProtocol';
import { canScanTransfer } from '../../transfer/services/transferAvailability';

export function qrDevice(): QrDevice {
  if (canScanTransfer()) return 'android';
  return canUseQuickShareLan() ? 'windows' : 'browser';
}

/** null = aún no se sabe; se supone que hay cámara y, si no, el lector lo dice. */
let cameraFound: boolean | null = null;

async function lookForCamera(): Promise<void> {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    cameraFound = devices.some((device) => device.kind === 'videoinput');
  } catch {
    cameraFound = null;
  }
}

if (typeof navigator !== 'undefined' && 'mediaDevices' in navigator) {
  // Solo pregunta qué aparatos hay: no enciende la cámara ni pide permiso
  void lookForCamera();
  navigator.mediaDevices.addEventListener('devicechange', () => void lookForCamera());
}

/** ¿Se puede ofrecer «Escanear código QR» aquí? En una PC sin cámara, no. */
export function canReadQr(): boolean {
  return 'mediaDevices' in navigator && cameraFound !== false;
}
