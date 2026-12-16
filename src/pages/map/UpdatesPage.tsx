import React, { useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, ScrollView, TouchableOpacity, View } from 'react-native';
import { Text } from '@/app.Commons/components/controls/text';
import { Input } from '@/app.Commons/components/controls/input';
import { CircleCheck, Clock, MessageCircle, MessageSquare, X } from '@/components/ui/icons';
import { useMissionMembers, useMissionMessages } from '@/client-side.Commons/services/missions/missionContextService';
import { useSendMessage, useSetMessageReadStatus } from '@/client-side.Commons/dataLayer/api/other/missionMessageApi';
import { useGetMyUser } from '@/client-side.Commons/dataLayer/api/user/myUserApi';
import type { UserMessageWithReadStatusDto } from '@/client-side.Commons/dataLayer/open-api/models/UserMessageWithReadStatusDto';
import { MapHeader } from './MapHeader';
import { MapBottomTabs } from './MapBottomTabs';
import { ShowApiErrorAlert } from '@/client-side.Commons/lib/show-api-error';
import { UserMessage2UserStatus } from "@/client-side.Commons/dataLayer/model/messages/UserMessage2UserStatus";

const MAX_LENGTH = 300;

function formatAgo(unixSeconds?: number): string {
    if (!unixSeconds) return '';
    const diff = Math.max(0, Math.floor(Date.now() / 1000 - unixSeconds));
    if (diff < 60) return 'just now';
    const min = Math.floor(diff / 60);
    if (min < 60) return `${min} min ago`;
    const hours = Math.floor(min / 60);
    if (hours < 24) return `${hours} h ago`;
    return `${Math.floor(hours / 24)} d ago`;
}

type Msg = UserMessageWithReadStatusDto;
type Item =
    | { kind: 'broadcast'; key: string; date: number; msg: Msg }
    | { kind: 'chat'; key: string; date: number; otherId: number; messages: Msg[]; latest: Msg; unreadCount: number };

export function UpdatesPage() {
    const messages = useMissionMessages();
    const members = useMissionMembers();
    const { data: me } = useGetMyUser();
    const myId = me?.Id;
    const [setRead] = useSetMessageReadStatus();
    const [sendMessage, { isLoading: isSending }] = useSendMessage();

    const [chatUserId, setChatUserId] = useState<number | null>(null);
    const [chatText, setChatText] = useState('');
    const chatScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

    const senderNames = new Map<number, string>();
    for (const m of members) {
        const u = m.User;
        if (u.Id == null) continue;
        const name = u.DisplayName || [u.FirstName, u.LastName].filter(Boolean).join(' ') || u.UserName;
        if (name) senderNames.set(u.Id, name);
    }
    const nameOf = (id?: number) => (id != null ? senderNames.get(id) : undefined) ?? (id != null ? `User ${id}` : 'Unknown');
    const isUnreadForMe = (m: Msg) => m.UserId !== myId && m.UserReadStatusId == UserMessage2UserStatus.Unread;

    // Broadcasts stay as individual cards; direct messages are grouped into one chat per other user.
    const items: Item[] = (() => {
        const dmGroups = new Map<number, Msg[]>();
        const result: Item[] = [];
        for (const m of messages) {
            if (m.ToUserId == null) {
                result.push({ kind: 'broadcast', key: `b${m.Id}`, date: m.Date ?? 0, msg: m });
                continue;
            }
            const otherId = m.UserId === myId ? m.ToUserId : m.UserId;
            if (otherId == null) continue;
            if (!dmGroups.has(otherId)) dmGroups.set(otherId, []);
            dmGroups.get(otherId)!.push(m);
        }
        for (const [otherId, msgs] of dmGroups) {
            const sorted = [...msgs].sort((a, b) => (b.Date ?? 0) - (a.Date ?? 0));
            result.push({
                kind: 'chat', key: `c${otherId}`, date: sorted[0].Date ?? 0, otherId,
                messages: sorted, latest: sorted[0], unreadCount: msgs.filter(isUnreadForMe).length,
            });
        }
        return result.sort((a, b) => b.date - a.date);
    })();

    const chatMessages = chatUserId == null ? [] : messages
        .filter((m) => (m.UserId === myId && m.ToUserId === chatUserId) || (m.UserId === chatUserId && m.ToUserId === myId))
        .sort((a, b) => (a.Date ?? 0) - (b.Date ?? 0));

    const closeChat = () => { if (!isSending) { setChatUserId(null); setChatText(''); } };

    const openChat = (item: Extract<Item, { kind: 'chat' }>) => {
        item.messages.filter(isUnreadForMe).forEach((m) => { if (m.Id != null) setRead(m.Id); });
        setChatText('');
        setChatUserId(item.otherId);
    };

    const sendReply = async () => {
        if (chatUserId == null || !chatText.trim() || isSending) return;
        try {
            await sendMessage({ Message: chatText.trim(), ToUserId: chatUserId }).unwrap();
            setChatText('');
        } catch (e) {
            ShowApiErrorAlert(e, 'Message not sent', 'Failed to send the message. Please try again.');
        }
    };

    const renderItem = (item: Item) => {
        if (item.kind === 'broadcast') {
            const m = item.msg;
            const unread = isUnreadForMe(m);
            const isMe = m.UserId === myId;
            return (
                <TouchableOpacity
                    key={item.key}
                    activeOpacity={0.8}
                    disabled={!unread || m.Id == null}
                    onPress={() => { if (m.Id != null) setRead(m.Id); }}
                    className={`flex-row gap-3 rounded-xl border p-3 ${unread ? 'border-blue-200 bg-blue-50' : 'border-green-200 bg-green-50'}`}
                >
                    <View className="pt-0.5">
                        {unread ? <MessageSquare size={18} color="#2563eb" /> : <CircleCheck size={18} color="#16a34a" />}
                    </View>
                    <View className="flex-1 gap-1">
                        <Text className="text-sm text-black">{m.Message}</Text>
                        <Text className="text-xs text-gray-600">— {isMe ? 'You' : nameOf(m.UserId)}</Text>
                        <View className="flex-row items-center gap-1">
                            <Clock size={12} color="#6b7280" />
                            <Text className="text-xs text-gray-500">{formatAgo(m.Date)}</Text>
                        </View>
                    </View>
                </TouchableOpacity>
            );
        }

        const fromMe = item.latest.UserId === myId;
        return (
            <TouchableOpacity
                key={item.key}
                testID={`chat-${item.otherId}`}
                activeOpacity={0.8}
                onPress={() => openChat(item)}
                className={`flex-row gap-3 rounded-xl border p-3 ${item.unreadCount > 0 ? 'border-blue-200 bg-blue-50' : 'border-border bg-muted'}`}
            >
                <View className="pt-0.5"><MessageCircle size={18} color="#2563eb" /></View>
                <View className="flex-1 gap-1">
                    <View className="flex-row items-center gap-2">
                        <Text className="flex-shrink text-sm font-bold text-black" numberOfLines={1}>{nameOf(item.otherId)}</Text>
                        {item.unreadCount > 0 && <View className="h-2 w-2 rounded-full bg-blue-600" />}
                    </View>
                    <Text className="text-sm text-black" numberOfLines={2}>
                        {fromMe ? <Text className="text-sm text-gray-500">You: </Text> : null}
                        {item.latest.Message}
                    </Text>
                    <View className="flex-row items-center gap-1">
                        <Clock size={12} color="#6b7280" />
                        <Text className="text-xs text-gray-500">{formatAgo(item.latest.Date)}</Text>
                    </View>
                </View>
            </TouchableOpacity>
        );
    };

    return (
        <View className="flex-1 bg-background">
            <MapHeader />
            <ScrollView className="flex-1" contentContainerClassName="p-4">
                <View className="gap-3 rounded-2xl border border-border bg-card p-4">
                    <Text className="text-lg font-bold">All Updates</Text>
                    {items.length === 0 && <Text className="text-sm text-muted-foreground">No updates yet.</Text>}
                    {items.map(renderItem)}
                </View>
            </ScrollView>
            <MapBottomTabs activeTab="Updates" />

            <Modal visible={chatUserId != null} transparent animationType="slide" onRequestClose={closeChat}>
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 justify-end bg-black/50">
                    <View className="max-h-[85%] gap-3 rounded-t-3xl bg-card p-5">
                        <View className="flex-row items-center justify-between">
                            <Text className="text-lg font-bold">{nameOf(chatUserId ?? undefined)}</Text>
                            <TouchableOpacity onPress={closeChat} className="p-1"><X size={20} color="#6b7280" /></TouchableOpacity>
                        </View>
                        <ScrollView
                            ref={chatScrollRef}
                            style={{ maxHeight: 300 }}
                            contentContainerClassName="gap-3"
                            onContentSizeChange={() => chatScrollRef.current?.scrollToEnd({ animated: false })}
                        >
                            {chatMessages.map((m, i) => {
                                const mine = m.UserId === myId;
                                return (
                                    <View key={m.Id ?? i} className={mine ? 'items-end' : 'items-start'}>
                                        <View className={`max-w-[80%] rounded-2xl px-4 py-2.5 ${mine ? 'bg-primary' : 'bg-muted'}`}>
                                            <Text className={`text-sm ${mine ? 'text-white' : 'text-black'}`}>{m.Message}</Text>
                                        </View>
                                        <Text className="mt-0.5 text-xs text-gray-500">{mine ? 'You' : nameOf(m.UserId)} · {formatAgo(m.Date)}</Text>
                                    </View>
                                );
                            })}
                        </ScrollView>
                        <View className="gap-1">
                            <Input
                                testID="chat-input"
                                className="native:h-24 h-24 rounded-2xl py-3"
                                style={{ textAlignVertical: 'top' }}
                                placeholder="Type a reply..."
                                multiline
                                maxLength={MAX_LENGTH}
                                value={chatText}
                                onChangeText={setChatText}
                                editable={!isSending}
                            />
                            <Text className="self-end text-sm text-muted-foreground">{chatText.length}/{MAX_LENGTH}</Text>
                        </View>
                        <View className="flex-row gap-3">
                            <TouchableOpacity className="flex-1 items-center rounded-xl bg-muted py-3" activeOpacity={0.8} onPress={closeChat}>
                                <Text className="font-bold">Close</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                testID="chat-send"
                                className={`flex-1 items-center rounded-xl bg-primary py-3 ${chatText.trim() && !isSending ? '' : 'opacity-50'}`}
                                activeOpacity={0.8}
                                disabled={!chatText.trim() || isSending}
                                onPress={sendReply}
                            >
                                {isSending ? <ActivityIndicator color="#fff" /> : <Text className="font-bold text-white">Send</Text>}
                            </TouchableOpacity>
                        </View>
                    </View>
                </KeyboardAvoidingView>
            </Modal>
        </View>
    );
}
