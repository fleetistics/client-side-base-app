import { useState } from 'react';
import { Linking, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/app.Commons/components/controls/text';
import { Copy, Phone, QrCode, Settings } from '@/components/ui/icons';
import { APP_CONFIG } from '@/client-side.Impl/config/app-config';
import { copyToClipboard } from './copy-to-clipboard';
import { JoinQrModal } from './JoinQrModal';
import { useGetActiveMissionQuery } from '@/client-side.Commons/dataLayer/api/company/missionApi';

const APP_NAME = APP_CONFIG.APP_NAME;

/** Blue top bar of the map pages (layout as in pssp main-map): mission info, team lead contact, gear to Settings. */
export function MapHeader() {
    const navigation = useNavigation<any>();
    const insets = useSafeAreaInsets();
    const { data: activeFullMission } = useGetActiveMissionQuery();
    const mission = activeFullMission?.Mission;
    const details = activeFullMission?.MissionDetails;
    const [showQr, setShowQr] = useState(false);
    const incident = mission?.Name || details?.IncidentName;
    const contact = details?.TeamLeadPhone || details?.TeamLeadEmail;

    return (
        <View className="gap-4 bg-primary px-5 pb-5" style={{ paddingTop: insets.top + 16 }}>
            <View className="flex-row items-center gap-3">
                <View className="flex-1 gap-1">
                    <View className="flex-row items-center gap-2">
                        <Text className="text-base font-bold text-white" numberOfLines={1}>{APP_NAME}</Text>
                        {!!details?.SubjectName && (
                            <>
                                <Text className="text-base text-white">•</Text>
                                <Text className="flex-shrink text-xl font-bold text-white" numberOfLines={1}>{details.SubjectName}</Text>
                            </>
                        )}
                    </View>
                    {!!incident && <Text className="text-base text-white" numberOfLines={1}>{incident}</Text>}
                    {!!mission?.JoinKey && (
                        <TouchableOpacity className="flex-row items-center gap-1.5" activeOpacity={0.7} onPress={() => setShowQr(true)}>
                            <Text className="text-sm text-white">Code: {mission.JoinKey}</Text>
                            <QrCode size={16} color="#fff" />
                        </TouchableOpacity>
                    )}
                </View>
                <TouchableOpacity testID="open-settings" className="p-2" activeOpacity={0.7} onPress={() => navigation.navigate('SettingsPage')}>
                    <Settings size={30} color="#fff" />
                </TouchableOpacity>
            </View>

            <View className="flex-row items-center gap-3">
                <View className="flex-1 gap-1">
                    <Text className="text-lg font-bold text-white" numberOfLines={1}>{details?.TeamLeadName ?? '—'}</Text>
                    {!!contact && (
                        <View className="flex-row items-center gap-2">
                            <Text className="flex-shrink text-base text-white" numberOfLines={1}>{contact}</Text>
                            <TouchableOpacity className="p-1" onPress={() => copyToClipboard(contact, details?.TeamLeadPhone ? 'Phone' : 'Email')}>
                                <Copy size={18} color="#fff" />
                            </TouchableOpacity>
                            {!!details?.TeamLeadPhone && (
                                <TouchableOpacity className="p-1" onPress={() => Linking.openURL(`tel:${details.TeamLeadPhone}`)}>
                                    <Phone size={18} color="#fff" />
                                </TouchableOpacity>
                            )}
                        </View>
                    )}
                </View>
                {/* Search button intentionally not implemented yet. */}
            </View>
            <JoinQrModal visible={showQr} onClose={() => setShowQr(false)} joinKey={mission?.JoinKey} joinQrCode={mission?.JoinQrCode} />
        </View>
    );
}
