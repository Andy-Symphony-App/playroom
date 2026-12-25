import type { DeviceCapabilityName, DeviceCapabilityReport } from '@playroom/shared';

const CAPABILITY_NAMES: DeviceCapabilityName[] = [
  'accelerometer',
  'gyroscope',
  'orientation',
  'shake',
  'touch',
  'multiTouch',
  'camera',
  'microphone',
  'audioPlayback',
];

function unknownCapabilities(): Record<DeviceCapabilityName, boolean | 'unknown'> {
  return Object.fromEntries(CAPABILITY_NAMES.map((name) => [name, 'unknown'])) as Record<
    DeviceCapabilityName,
    boolean | 'unknown'
  >;
}

export function createEmptyCapabilityReport(userAgent = ''): DeviceCapabilityReport {
  return {
    secureContext: false,
    capabilities: unknownCapabilities(),
    userAgent,
    collectedAt: Date.now(),
  };
}

export function collectCapabilityReport(
  source: {
    isSecureContext?: boolean;
    userAgent?: string;
    maxTouchPoints?: number;
    hasDeviceMotion?: boolean;
    hasDeviceOrientation?: boolean;
    hasMediaDevices?: boolean;
    hasAudioContext?: boolean;
  } = {},
): DeviceCapabilityReport {
  const capabilities = unknownCapabilities();
  const touchPoints = source.maxTouchPoints ?? 0;

  capabilities.touch = touchPoints > 0;
  capabilities.multiTouch = touchPoints > 1;
  capabilities.audioPlayback = Boolean(source.hasAudioContext);

  // Sensor, camera and microphone APIs can exist in the browser and still fail
  // on a physical device. Report unknown until a trusted-HTTPS hardware test.
  if (source.hasDeviceMotion) {
    capabilities.accelerometer = 'unknown';
    capabilities.gyroscope = 'unknown';
    capabilities.shake = 'unknown';
  } else if (source.hasDeviceMotion === false) {
    capabilities.accelerometer = false;
    capabilities.gyroscope = false;
    capabilities.shake = false;
  }

  if (source.hasDeviceOrientation === false) {
    capabilities.orientation = false;
  }

  if (source.hasMediaDevices === false) {
    capabilities.camera = false;
    capabilities.microphone = false;
  }

  return {
    secureContext: Boolean(source.isSecureContext),
    capabilities,
    userAgent: source.userAgent ?? '',
    collectedAt: Date.now(),
  };
}

export function collectBrowserCapabilityReport(): DeviceCapabilityReport {
  if (typeof window === 'undefined') {
    return createEmptyCapabilityReport();
  }

  return collectCapabilityReport({
    isSecureContext: window.isSecureContext,
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints,
    hasDeviceMotion: 'DeviceMotionEvent' in window,
    hasDeviceOrientation: 'DeviceOrientationEvent' in window,
    hasMediaDevices: Boolean(navigator.mediaDevices?.getUserMedia),
    hasAudioContext: 'AudioContext' in window || 'webkitAudioContext' in window,
  });
}
