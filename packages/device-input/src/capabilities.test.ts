import { describe, expect, it } from 'vitest';
import { collectCapabilityReport } from './capabilities.js';

describe('capability reporting', () => {
  it('does not claim sensor support from API presence alone', () => {
    const report = collectCapabilityReport({
      isSecureContext: false,
      hasDeviceMotion: true,
      hasDeviceOrientation: true,
      hasMediaDevices: true,
      maxTouchPoints: 5,
      hasAudioContext: true,
    });

    expect(report.capabilities.accelerometer).toBe('unknown');
    expect(report.capabilities.shake).toBe('unknown');
    expect(report.capabilities.camera).toBe('unknown');
    expect(report.capabilities.touch).toBe(true);
    expect(report.capabilities.multiTouch).toBe(true);
    expect(report.secureContext).toBe(false);
  });

  it('marks missing motion APIs as unavailable', () => {
    const report = collectCapabilityReport({
      hasDeviceMotion: false,
      hasDeviceOrientation: false,
      hasMediaDevices: false,
    });

    expect(report.capabilities.accelerometer).toBe(false);
    expect(report.capabilities.orientation).toBe(false);
    expect(report.capabilities.camera).toBe(false);
  });
});
