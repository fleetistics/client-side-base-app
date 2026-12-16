import Clipboard from '@react-native-clipboard/clipboard';
import { GlobalToast } from '@/client-side.Commons/lib/global-toast';

/** Copies text to the system clipboard and confirms with a toast ("<label> copied"). */
export function copyToClipboard(text: string, label = 'Text'): void {
    Clipboard.setString(text);
    GlobalToast.ShowSuccess(`${label} copied`);
}
