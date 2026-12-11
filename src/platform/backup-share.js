import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
export function createBackupGateway(native) {
  async function exportFile(text) {
    const name = `orbit-${new Date().toISOString().slice(0, 10)}.json`;
    if (native) {
      const { uri } = await Filesystem.writeFile({
        path: name,
        data: text,
        directory: Directory.Cache,
        encoding: Encoding.UTF8,
      });
      await Share.share({
        title: 'Резервная копия Orbit',
        url: uri,
        dialogTitle: 'Сохранить свой космос',
      });
    } else {
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }
  return { share: exportFile };
}
