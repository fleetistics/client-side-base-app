import { Image, Modal, Share, TouchableOpacity, View } from 'react-native';
import { Text } from '@/app.Commons/components/controls/text';
import { Share2, X } from '@/components/ui/icons';

type Props = {
    visible: boolean;
    onClose: () => void;
    joinKey?: string;
    joinQrCode?: string;
};

/** Full-screen join code + QR of the active mission (migrated from pssp join-qr-modal). */
export function JoinQrModal({ visible, onClose, joinKey, joinQrCode }: Props) {
    async function shareAndClose() {
        if (joinKey) {
            try {
                await Share.share({ message: `Join our mission with code: ${joinKey}` });
            } catch {
                // share sheet dismissed or failed - close anyway
            }
        }
        onClose();
    }

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
            <TouchableOpacity className="flex-1 items-center justify-center gap-4 bg-black/85 p-8" activeOpacity={0.9} onPress={onClose}>
                <TouchableOpacity className="absolute right-5 top-14 rounded-full bg-white/15 p-2" onPress={onClose} hitSlop={10}>
                    <X size={26} color="#fff" />
                </TouchableOpacity>
                {!!joinKey && (
                    <View className="flex-row items-center gap-3">
                        <TouchableOpacity onPress={shareAndClose}>
                            <Text className="text-2xl font-bold tracking-[3px] text-white">Code: {joinKey}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity className="rounded-full bg-white/15 p-2" onPress={shareAndClose} hitSlop={10}>
                            <Share2 size={20} color="#fff" />
                        </TouchableOpacity>
                    </View>
                )}
                {!!joinQrCode && (
                    <TouchableOpacity onPress={onClose} activeOpacity={0.9} className="w-full">
                        <Image source={{ uri: joinQrCode }} className="aspect-square w-full" resizeMode="contain" />
                    </TouchableOpacity>
                )}
            </TouchableOpacity>
        </Modal>
    );
}
