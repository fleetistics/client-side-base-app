import { useMemo, useState, type ReactNode } from 'react';
import { Alert, FlatList, Image, Linking, TextInput, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Text } from '@/app.Commons/components/controls/text';
import { ChevronDown, ChevronUp, MapPin, MessageSquare, Phone, Star, TriangleAlert, Users } from '@/components/ui/icons';
import { useMissionMapItems, useMissionMembers } from '@/client-side.Commons/services/missions/missionContextService';
import type { MissionMemberItem } from '@/client-side.Commons/services/missions/mission-context';
import { useGetMyFavoriteUserIdsQuery, useSetFavoriteUserMutation } from '@/client-side.Commons/dataLayer/api/company/userFavoriteApi';
import { useCompleteUserEmergencyAlertMutation, useCreateUserEmergencyAlertMutation } from '@/client-side.Commons/dataLayer/api/user/userEmergencyApi';
import { UserSessionContext } from '@/client-side.Commons/userSession/userSessionContext';
import { LocationService } from '@/app.Commons/services/location/location-service';
import { ShareUpdateModal } from './ShareUpdateModal';
import { useGetActiveMissionQuery } from '@/client-side.Commons/dataLayer/api/company/missionApi';
import { MapHeader } from './MapHeader';
import { MapBottomTabs } from './MapBottomTabs';
import { ShowApiErrorAlert } from '@/client-side.Commons/lib/show-api-error';

const AVATAR_COLORS = ['#4caf50', '#2196f3', '#ff9800', '#9c27b0', '#e53935', '#00bcd4', '#ff5722', '#607d8b'];
const EMPTY_IDS: number[] = [];

function memberName(m: MissionMemberItem): string {
    const u = m.User;
    const full = [u.FirstName, u.LastName].filter(Boolean).join(' ');
    return u.DisplayName || full || u.UserName || `User ${u.Id}`;
}

function initials(name: string): string {
    const parts = name.trim().split(/\s+/);
    return (parts.length >= 2 ? parts[0][0] + parts[parts.length - 1][0] : name[0] ?? '?').toUpperCase();
}

function formatAgo(unixSeconds?: number): string {
    if (!unixSeconds) return '';
    const diff = Math.max(0, Math.floor(Date.now() / 1000 - unixSeconds));
    if (diff < 60) return 'Active now';
    const min = Math.floor(diff / 60);
    if (min < 60) return `${min} min ago`;
    const hours = Math.floor(min / 60);
    if (hours < 24) return `${hours} h ago`;
    return `${Math.floor(hours / 24)} d ago`;
}

function Avatar({ member }: { member: MissionMemberItem }) {
    const u = member.User;
    const name = memberName(member);
    const url = u.AvatarImage?.PreviewUrl ?? u.AvatarImage?.Url;
    return url ? (
        <Image source={{ uri: url }} className="h-11 w-11 rounded-full" />
    ) : (
        <View className="h-11 w-11 items-center justify-center rounded-full" style={{ backgroundColor: AVATAR_COLORS[(u.Id ?? 0) % AVATAR_COLORS.length] }}>
            <Text className="text-base font-bold text-white">{initials(name)}</Text>
        </View>
    );
}

function ActionButton({ label, icon, bg, onPress, disabled, danger, testID }: {
    label: string; icon: ReactNode; bg: string; onPress: () => void; disabled?: boolean; danger?: boolean; testID?: string;
}) {
    return (
        <TouchableOpacity
            testID={testID}
            disabled={disabled}
            activeOpacity={0.8}
            onPress={onPress}
            className={`flex-1 items-center justify-center gap-1.5 rounded-xl border py-3 ${danger ? 'border-red-300 bg-red-50' : 'border-border bg-card'} ${disabled ? 'opacity-40' : ''}`}
        >
            <View className={`h-10 w-10 items-center justify-center rounded-full ${bg}`}>{icon}</View>
            <Text className={`text-center text-xs font-bold ${danger ? 'text-red-700' : ''}`}>{label}</Text>
        </TouchableOpacity>
    );
}

export function TeamPage() {
    const navigation = useNavigation<any>();
    const members = useMissionMembers();
    const mapItems = useMissionMapItems();
    const { data: favoriteIds = EMPTY_IDS } = useGetMyFavoriteUserIdsQuery();
    const [setFavoriteUser] = useSetFavoriteUserMutation();
    const [search, setSearch] = useState('');
    const [expandedId, setExpandedId] = useState<number | null>(null);
    const [messageTo, setMessageTo] = useState<{ id: number; name: string } | null>(null);
    const [completeAlert, { isLoading: isCompleting }] = useCompleteUserEmergencyAlertMutation();
    const [createAlert, { isLoading: isCreating }] = useCreateUserEmergencyAlertMutation();
    const { data: activeMission } = useGetActiveMissionQuery();
    // The member whose email equals the mission's team lead email is the Team Lead; everyone else is an Officer.
    const leadEmail = activeMission?.MissionDetails?.TeamLeadEmail?.trim().toLowerCase();

    // userId -> time of the latest location update on the map.
    const lastUpdates = useMemo(() => new Map(mapItems.map((i) => [i.UserId, i.LatestOnMapUpdate])), [mapItems]);
    const favorites = useMemo(() => new Set(favoriteIds), [favoriteIds]);

    // Same logic as pssp: filter by name/phone, favorites first.
    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        const list = members.filter((m) => !q || memberName(m).toLowerCase().includes(q) || m.User.Phone?.toLowerCase().includes(q));
        return list
            .map((m, i) => ({ m, i, fav: favorites.has(m.User.Id ?? -1) }))
            .sort((a, b) => (a.fav === b.fav ? a.i - b.i : a.fav ? -1 : 1))
            .map((x) => x.m);
    }, [members, search, favorites]);

    const toggleFavorite = (userId: number, isFavorite: boolean) =>
        setFavoriteUser({ UserId: userId, IsFavorite: !isFavorite });

    const sendSos = async (userId: number) => {
        let latitude: number | undefined;
        let longitude: number | undefined;
        // Own SOS carries this device's location; for others the server has no fix, so it is sent without one.
        if (userId === UserSessionContext.UserId) {
            try {
                const loc = await LocationService.GetInstance().GetSmartLatestGPSLocation();
                if (loc?.Lat && loc?.Lng) { latitude = loc.Lat; longitude = loc.Lng; }
            } catch { /* send the alert without a location */ }
        }
        try {
            await createAlert({ userId, body: { Latitude: latitude, Longitude: longitude } }).unwrap();
        } catch (e) {
            ShowApiErrorAlert(e, 'Emergency alert not sent', 'Failed to send the emergency alert. Please try again.');
        }
    };

    const confirmSendSos = (userId: number, name: string) =>
        Alert.alert('Emergency Alert', `Send an SOS for ${name}?`, [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Send SOS', style: 'destructive', onPress: () => sendSos(userId) },
        ]);

    const confirmCancelSos = (userId: number, name: string) =>
        Alert.alert('Cancel SOS', `Cancel the emergency alert of ${name}?`, [
            { text: 'No', style: 'cancel' },
            {
                text: 'Yes, cancel SOS',
                style: 'destructive',
                onPress: () => completeAlert({ userId }).unwrap().catch((e) => ShowApiErrorAlert(e, 'SOS not cancelled', 'Failed to cancel the SOS. Please try again.')),
            },
        ]);

    const renderItem = ({ item: m }: { item: MissionMemberItem }) => {
        const id = m.User.Id ?? -1;
        const name = memberName(m);
        const isFav = favorites.has(id);
        const isExpanded = expandedId === id;
        const hasAlert = !!m.Alert && !m.Alert.CompletedDate;
        const isLead = !!leadEmail && m.User.Email?.trim().toLowerCase() === leadEmail;
        const ago = formatAgo(lastUpdates.get(id));
        const Chevron = isExpanded ? ChevronUp : ChevronDown;
        return (
            <View className={`overflow-hidden rounded-xl border bg-card ${hasAlert ? 'border-red-500' : 'border-border'}`}>
                <TouchableOpacity className="flex-row items-center gap-3 p-3" activeOpacity={0.7} onPress={() => setExpandedId(isExpanded ? null : id)}>
                    <View>
                        <Avatar member={m} />
                        <TouchableOpacity
                            testID={`favorite-${id}`}
                            className="absolute -bottom-1 -left-1 h-5 w-5 items-center justify-center rounded-full border border-border bg-white"
                            hitSlop={8}
                            onPress={() => toggleFavorite(id, isFav)}
                        >
                            <Star size={12} color={isFav ? '#f59e0b' : '#9ca3af'} fill={isFav ? '#f59e0b' : '#9ca3af'} />
                        </TouchableOpacity>
                    </View>
                    <View className="flex-1 gap-0.5">
                        <View className="flex-row items-center gap-1.5">
                            <Text className="flex-shrink text-base font-bold" numberOfLines={1}>{name}</Text>
                            {isLead && <View testID={`team-lead-mark-${id}`} className="h-2.5 w-2.5 rounded-full bg-green-500" />}
                            {hasAlert && (
                                <View testID={`sos-${id}`} className="rounded bg-red-600 px-1.5 py-0.5">
                                    <Text className="text-[10px] font-bold uppercase text-white">sos</Text>
                                </View>
                            )}
                        </View>
                        <Text className="text-sm text-muted-foreground">{isLead ? 'Team Lead' : 'Officer'}</Text>
                        {!!ago && <Text className="text-xs text-muted-foreground">{ago}</Text>}
                    </View>
                    <Chevron size={20} color="#6b7280" />
                </TouchableOpacity>
                {isExpanded && (
                    <View className="gap-3 border-t border-border bg-muted p-3">
                        <View className="flex-row items-center justify-between">
                            {m.User.Phone ? (
                                <TouchableOpacity className="flex-row items-center gap-2" onPress={() => Linking.openURL(`tel:${m.User.Phone}`)}>
                                    <Phone size={16} color="#6b7280" />
                                    <Text className="text-sm text-primary">{m.User.Phone}</Text>
                                </TouchableOpacity>
                            ) : <View />}
                            {hasAlert && (
                                <View className="rounded-full bg-red-500 px-3 py-1">
                                    <Text className="text-xs font-bold text-white">Emergency</Text>
                                </View>
                            )}
                        </View>
                        <View className="flex-row gap-2">
                            <ActionButton testID={`call-${id}`} label="Call" disabled={!m.User.Phone} icon={<Phone size={20} color="#fff" />} bg="bg-green-500"
                                onPress={() => Linking.openURL(`tel:${m.User.Phone}`)} />
                            <ActionButton testID={`find-on-map-${id}`} label="Map" icon={<MapPin size={20} color="#fff" />} bg="bg-blue-600"
                                onPress={() => navigation.navigate('MainMap', { userId: id })} />
                            <ActionButton testID={`message-${id}`} label="Message" icon={<MessageSquare size={20} color="#fff" />} bg="bg-indigo-600"
                                onPress={() => setMessageTo({ id, name })} />
                            {!hasAlert && (
                                <ActionButton testID={`send-sos-${id}`} label="SOS" danger disabled={isCreating}
                                    icon={<TriangleAlert size={20} color="#fff" />} bg="bg-red-600" onPress={() => confirmSendSos(id, name)} />
                            )}
                            {hasAlert && (
                                <ActionButton testID={`cancel-sos-${id}`} label={'Cancel\nSOS'} danger disabled={isCompleting}
                                    icon={<TriangleAlert size={20} color="#fff" />} bg="bg-red-600" onPress={() => confirmCancelSos(id, name)} />
                            )}
                        </View>
                    </View>
                )}
            </View>
        );
    };

    return (
        <View className="flex-1 bg-background">
            <MapHeader />
            <View className="flex-1 gap-3 p-4">
                <Text className="text-lg font-bold">Team Members</Text>
                <TextInput
                    testID="team-search"
                    className="rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-foreground"
                    placeholder="Search by name or phone..."
                    placeholderTextColor="#9ca3af"
                    value={search}
                    onChangeText={setSearch}
                />
                <FlatList
                    data={filtered}
                    keyExtractor={(m) => String(m.User.Id)}
                    renderItem={renderItem}
                    ItemSeparatorComponent={() => <View className="h-2" />}
                    keyboardShouldPersistTaps="handled"
                    ListEmptyComponent={
                        <View className="items-center gap-3 pt-12">
                            <Users size={48} color="#9ca3af" />
                            <Text className="text-sm text-muted-foreground">{search ? 'No members match your search' : 'No team members yet'}</Text>
                        </View>
                    }
                />
            </View>
            <ShareUpdateModal visible={!!messageTo} toUser={messageTo ?? undefined} onClose={() => setMessageTo(null)} />
            <MapBottomTabs activeTab="Team" />
        </View>
    );
}
