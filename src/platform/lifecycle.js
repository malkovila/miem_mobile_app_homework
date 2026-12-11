import { App } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';

export function createLifecycleGateway({ native, platform }) {
  return {
    visible: () => !document.hidden,
    async listen({ active, back }) {
      const cleanups = [];
      const visibility = () => active(!document.hidden);
      const pageShow = () => active(true);
      document.addEventListener('visibilitychange', visibility);
      window.addEventListener('pageshow', pageShow);
      cleanups.push(
        () => document.removeEventListener('visibilitychange', visibility),
        () => window.removeEventListener('pageshow', pageShow),
      );
      if (native) {
        await StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
        const handle = await App.addListener('appStateChange', ({ isActive }) => active(isActive));
        cleanups.push(() => handle.remove());
        if (platform === 'android') {
          const button = await App.addListener('backButton', back);
          cleanups.push(() => button.remove());
        }
      }
      return () => {
        for (const cleanup of cleanups) cleanup();
      };
    },
    async minimize() {
      if (native && platform === 'android') await App.minimizeApp();
    },
  };
}
