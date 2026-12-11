import { Capacitor } from '@capacitor/core';
import { createNotificationGateway } from './notifications.js';
import { createHapticsGateway } from './haptics.js';
import { createBackupGateway } from './backup-share.js';
import { createLifecycleGateway } from './lifecycle.js';
import { createStationAudio } from './audio.js';

export function createPlatform(clock) {
  const native = Capacitor.isNativePlatform();
  return {
    capabilities: Object.freeze({ notifications: native, haptics: native }),
    notifications: createNotificationGateway({ native, clock }),
    haptics: createHapticsGateway(native),
    backup: createBackupGateway(native),
    lifecycle: createLifecycleGateway({ native, platform: Capacitor.getPlatform() }),
    audio: createStationAudio(),
  };
}
