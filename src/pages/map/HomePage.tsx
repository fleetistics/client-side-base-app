import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Text } from '@/app.Commons/components/controls/text';
import { Clock, Pencil, Share2, TriangleAlert } from '@/components/ui/icons';
import { useGetActiveMissionQuery } from '@/client-side.Commons/dataLayer/api/company/missionApi';
import { MissionContextService, useMissionMessages } from '@/client-side.Commons/services/missions/missionContextService';
import { useCreateMyEmergencyAlert } from '@/client-side.Commons/dataLayer/api/user/myUserEmergencyAlertApi';
import { UserSessionContext } from '@/client-side.Commons/userSession/userSessionContext';
import { LocationService } from '@/app.Commons/services/location/location-service';
import { ShareUpdateModal } from './ShareUpdateModal';
import { MapHeader } from './MapHeader';
import { MapBottomTabs } from './MapBottomTabs';
import { ShowApiErrorAlert } from '@/client-side.Commons/lib/show-api-error';

const RECENT_UPDATES_COUNT = 5;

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

function formatDate(unixSeconds?: number): string | undefined {
    if (!unixSeconds) return undefined;
    return new Date(unixSeconds * 1000).toLocaleDateString();
}

function Card({ title, children, headerRight }: { title: string; children: React.ReactNode; headerRight?: React.ReactNode }) {
    return (
        <View className="gap-3 rounded-2xl border border-border bg-card p-4">
            <View className="flex-row items-center justify-between">
                <Text className="text-lg font-bold">{title}</Text>
                {headerRight}
            </View>
            {children}
        </View>
    );
}

function Field({ label, value }: { label: string; value?: string }) {
    if (!value) return null;
    return (
        <Text className="text-sm">
            <Text className="text-sm font-bold">{label}: </Text>
            {value}
        </Text>
    );
}

export function HomePage() {
    const navigation = useNavigation<any>();
    const { data: activeFullMission } = useGetActiveMissionQuery();
    const messages = useMissionMessages();
    // Start() is otherwise only called when a mission is created; no-op if already started.
    useEffect(() => {
        if (activeFullMission) MissionContextService.Start();
    }, [activeFullMission]);
    const [shareOpen, setShareOpen] = useState(false);
    const [createAlert, { isLoading: isSendingAlert }] = useCreateMyEmergencyAlert();

    const sendEmergencyAlert = async () => {
        try {
            let latitude: number | undefined;
            let longitude: number | undefined;
            try {
                const loc = await LocationService.GetInstance().GetSmartLatestGPSLocation();
                if (loc?.Lat && loc?.Lng) { latitude = loc.Lat; longitude = loc.Lng; }
            } catch { /* send the alert without a location */ }
            await createAlert({ latitude, longitude }).unwrap();
            Alert.alert('Emergency Alert', 'Your alert has been sent.');
        } catch (e) {
            ShowApiErrorAlert(e, 'Emergency alert not sent', 'Failed to send the emergency alert. Please try again.');
        }
    };

    const confirmEmergencyAlert = () =>
        Alert.alert('Emergency Alert', 'Send an emergency alert to your team with your current location?', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Send Alert', style: 'destructive', onPress: sendEmergencyAlert },
        ]);
    const details = activeFullMission?.MissionDetails;
    const creatorId = activeFullMission?.Mission?.CreatorUserId;
    const isCreator = creatorId != null && creatorId === UserSessionContext.UserId;

    const subject = [details?.SubjectName, details?.Age && `${details.Age} yrs`, details?.Sex, details?.Race].filter(Boolean).join(', ');
    const recent = [...messages].sort((a, b) => (b.Date ?? 0) - (a.Date ?? 0)).slice(0, RECENT_UPDATES_COUNT);

    return (
        <View className="flex-1 bg-background">
            <MapHeader />
            <ScrollView className="flex-1" contentContainerClassName="gap-4 p-4">
                <Card title="Quick Actions">
                    <View className="flex-row gap-3">
                        <TouchableOpacity testID="leave-team" className="flex-1 items-center rounded-xl bg-gray-500 py-3" activeOpacity={0.8}>
                            <Text className="font-bold text-white">Leave Team</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            testID="share-update"
                            className="flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-primary py-3"
                            activeOpacity={0.8}
                            onPress={() => setShareOpen(true)}
                        >
                            <Share2 size={16} color="#fff" />
                            <Text className="font-bold text-white">Share Update</Text>
                        </TouchableOpacity>
                    </View>
                    <TouchableOpacity
                        testID="emergency-alert"
                        className="flex-row items-center justify-center gap-2 rounded-xl bg-red-600 py-3"
                        activeOpacity={0.8}
                        disabled={isSendingAlert}
                        onPress={confirmEmergencyAlert}
                    >
                        {isSendingAlert ? <ActivityIndicator color="#fff" /> : <TriangleAlert size={16} color="#fff" />}
                        <Text className="font-bold uppercase text-white">Emergency Alert</Text>
                    </TouchableOpacity>
                </Card>

                <Card
                    title="Team Brief"
                    headerRight={isCreator ? (
                        <TouchableOpacity
                            testID="edit-mission"
                            hitSlop={8}
                            className="h-8 w-8 items-center justify-center rounded-full bg-muted"
                            onPress={() => navigation.navigate('EditMissionDetailsPage')}
                            accessibilityRole="button"
                            accessibilityLabel="Edit"
                        >
                            <Pencil size={16} className="text-muted-foreground" />
                        </TouchableOpacity>
                    ) : undefined}
                >
                    <Field label="Name" value={subject} />
                    <Field label="Description" value={details?.Description} />
                    <Field label="Last Seen" value={details?.LastLocation} />
                    <Field label="Date" value={formatDate(details?.LastSeenDate)} />
                    <Field label="Notes" value={details?.Notes} />
                    {!!(details?.TeamLeadName || details?.TeamLeadPhone || details?.TeamLeadEmail) && (
                        <View className="gap-1 border-t border-border pt-3">
                            <Text className="text-sm font-bold">Team Lead</Text>
                            <Field label="Name" value={details?.TeamLeadName} />
                            <Field label="Phone" value={details?.TeamLeadPhone} />
                            <Field label="Email" value={details?.TeamLeadEmail} />
                        </View>
                    )}
                </Card>

                <Card title="Recent Updates">
                    {recent.length === 0 && <Text className="text-sm text-muted-foreground">No updates yet.</Text>}
                    {recent.map((m, i) => (
                        <View key={m.Id ?? i} className="gap-1 rounded-xl border border-border bg-muted p-3">
                            <Text className="text-sm">{m.Message}</Text>
                            <View className="flex-row items-center gap-1">
                                <Clock size={12} color="#6b7280" />
                                <Text className="text-xs text-muted-foreground">{formatAgo(m.Date)}</Text>
                            </View>
                        </View>
                    ))}
                    {messages.length > 0 && (
                        <TouchableOpacity className="items-center py-1" onPress={() => navigation.navigate('UpdatesPage')}>
                            <Text className="text-sm font-bold text-primary">View All Updates →</Text>
                        </TouchableOpacity>
                    )}
                </Card>
            </ScrollView>
            <ShareUpdateModal visible={shareOpen} onClose={() => setShareOpen(false)} />
            <MapBottomTabs activeTab="Home" />
        </View>
    );
}
