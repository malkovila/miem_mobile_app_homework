import { Haptics, NotificationType } from '@capacitor/haptics';
export function createHapticsGateway(native) {
  async function feedback(enabled) {
    if (native && enabled)
      await Haptics.notification({ type: NotificationType.Success }).catch(() => {});
  }
  return { success: feedback };
}
