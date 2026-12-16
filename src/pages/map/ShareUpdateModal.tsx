import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, TouchableOpacity, View } from 'react-native';
import { Text } from '@/app.Commons/components/controls/text';
import { Input } from '@/app.Commons/components/controls/input';
import { useSendMessage } from '@/client-side.Commons/dataLayer/api/other/missionMessageApi';
import { ShowApiErrorAlert } from '@/client-side.Commons/lib/show-api-error';

const MAX_LENGTH = 300;

type ShareUpdateModalProps = {
    visible: boolean;
    onClose: () => void;
    /** When set the message goes to this user only; otherwise it is broadcast to the whole mission. */
    toUser?: { id: number; name: string };
};

export function ShareUpdateModal({ visible, onClose, toUser }: ShareUpdateModalProps) {
    const [text, setText] = useState('');
    const [sendMessage, { isLoading }] = useSendMessage();
    const canSend = text.trim().length > 0 && !isLoading;

    const close = () => {
        if (isLoading) return;
        setText('');
        onClose();
    };

    const share = async () => {
        try {
            await sendMessage({ Message: text.trim(), ToUserId: toUser?.id }).unwrap();
            setText('');
            onClose();
        } catch (e) {
            ShowApiErrorAlert(e, 'Update not shared', 'Failed to share the update. Please try again.');
        }
    };

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 justify-center bg-black/50 px-6">
                <View className="gap-4 rounded-3xl bg-card p-6">
                    <Text className="text-xl font-bold">{toUser ? `Message ${toUser.name}` : 'Share Update'}</Text>
                    <View className="gap-1">
                        <Input
                            testID="share-update-input"
                            className="native:h-32 h-32 rounded-2xl py-3"
                            style={{ textAlignVertical: 'top' }}
                            placeholder="What's happening? (max 300 characters)"
                            multiline
                            maxLength={MAX_LENGTH}
                            value={text}
                            onChangeText={setText}
                            editable={!isLoading}
                        />
                        <Text className="self-end text-sm text-muted-foreground">{text.length}/{MAX_LENGTH}</Text>
                    </View>
                    <View className="flex-row gap-3">
                        <TouchableOpacity testID="share-update-cancel" className="flex-1 items-center rounded-xl bg-muted py-3" activeOpacity={0.8} onPress={close}>
                            <Text className="font-bold">Cancel</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            testID="share-update-send"
                            className={`flex-1 items-center rounded-xl bg-primary py-3 ${canSend ? '' : 'opacity-50'}`}
                            activeOpacity={0.8}
                            disabled={!canSend}
                            onPress={share}
                        >
                            {isLoading ? <ActivityIndicator color="#fff" /> : <Text className="font-bold text-white">Share</Text>}
                        </TouchableOpacity>
                    </View>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
}
