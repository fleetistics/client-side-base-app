import { useState } from 'react';
import { Alert, Switch, TouchableOpacity, View } from 'react-native';
import { Text } from '@/app.Commons/components/controls/text';
import { PanelPage } from '@/components/ui/panel-page';
import {
    CircleUser, Fingerprint, Plus, RefreshCw, Trash2, TriangleAlert, Users,
    type LucideIcon,
} from '@/components/ui/icons';
import { useColorScheme } from '@/uiColorScheme/useColorScheme';
import { NAV_THEME } from '@/uiColorScheme/constants';
import { useGetMyUser } from '@/client-side.Commons/dataLayer/api/user/myUserApi';
import { useCloseMissionMutation, useGetActiveMissionQuery, useLeaveMissionMutation } from '@/client-side.Commons/dataLayer/api/company/missionApi';
import { GlobalToast } from '@/client-side.Commons/lib/global-toast';
import { MobileSessionKeyStore } from '@/client-side.Impl/userSession/MobileSessionKeyStore';
import { GlobalNavigateReset } from '@/client-side.Impl/utils/global-navigate-app';
import type { ScreenProps } from '@/navigator/pages-config';
import { ShowApiError } from '@/client-side.Commons/lib/show-api-error';

type RowProps = {
    icon: LucideIcon;
    title: string;
    subtitle?: string;
    danger?: boolean;
    onPress?: () => void;
    toggle?: { value: boolean; onChange: (v: boolean) => void; disabled?: boolean };
};

function Row({ icon: Icon, title, subtitle, danger, onPress, toggle }: RowProps) {
    const { colorScheme } = useColorScheme();
    const colors = NAV_THEME[colorScheme].colors;
    const color = danger ? '#dc2626' : colors.text;
    return (
        <TouchableOpacity
            className="flex-row items-center gap-4 border-b border-border px-5 py-4"
            activeOpacity={toggle ? 1 : 0.7}
            onPress={toggle ? () => !toggle.disabled && toggle.onChange(!toggle.value) : onPress}
        >
            <Icon size={22} color={color} />
            <View className="flex-1">
                <Text className="font-medium" style={danger ? { color } : undefined}>{title}</Text>
                {!!subtitle && <Text className="text-sm text-muted-foreground">{subtitle}</Text>}
            </View>
            {/* The whole row is the touch target. If the Switch also handled taps, one tap on it would fire both its
                onValueChange and the row's onPress, toggling twice (off -> on again, nothing saved). */}
            {toggle && (
                <View pointerEvents="none">
                    <Switch value={toggle.value} disabled={toggle.disabled} />
                </View>
            )}
        </TouchableOpacity>
    );
}

export function SettingsPage({ navigation }: ScreenProps<'SettingsPage'>) {
    const { data: myUser } = useGetMyUser();
    const { data: activeFullMission } = useGetActiveMissionQuery();
    const [leaveMission] = useLeaveMissionMutation();
    const [closeMission] = useCloseMissionMutation();
    // null = the device has no (enrolled) biometrics: the switch is disabled.
    const biometryType = MobileSessionKeyStore.GetBiometryType();
    const [isBiometryEnabled, setIsBiometryEnabled] = useState(() => MobileSessionKeyStore.IsBiometryEnabled());
    const [isBiometryBusy, setIsBiometryBusy] = useState(false);
    const name = myUser?.DisplayName || [myUser?.FirstName, myUser?.LastName].filter(Boolean).join(' ') || myUser?.UserName;
    const creatorUserId = activeFullMission?.Mission?.CreatorUserId;
    const isMissionCreator = creatorUserId != null && creatorUserId === myUser?.Id;

    const toggleBiometry = async (enabled: boolean) => {
        setIsBiometryBusy(true);
        try {
            await MobileSessionKeyStore.GetInstance().SetBiometricsEnabled(enabled);
        } catch (error) {
            GlobalToast.ShowError('Could not change the biometric setting');
            console.warn('[SettingsPage] SetBiometricsEnabled failed', error);
        } finally {
            // Show what was actually stored: the store falls back to non-biometric storage if the write fails.
            setIsBiometryEnabled(MobileSessionKeyStore.IsBiometryEnabled());
            setIsBiometryBusy(false);
        }
    };

    const confirmAndRun = (title: string, message: string, confirmText: string, action: () => Promise<unknown>) => {
        Alert.alert(title, message, [
            { text: 'No', style: 'cancel' },
            {
                text: confirmText, style: 'destructive',
                onPress: async () => {
                    try {
                        await action();
                        GlobalNavigateReset('FirstChoicePage');
                    } catch (e) {
                        ShowApiError(e, `Couldn't ${title.toLowerCase()} - please try again`);
                    }
                },
            },
        ]);
    };
    const onLeaveTeam = () => confirmAndRun('Leave Team', 'Are you sure you want to leave the team?', 'Leave', () => leaveMission().unwrap());
    const onCancelTeam = () => confirmAndRun('Cancel Team', 'This closes the team for all its members. Continue?', 'Cancel Team', () => closeMission().unwrap());

    return (
        <PanelPage title="Settings" onBack={() => navigation.goBack()} contentClassName="">
            <View className="flex-row items-center gap-3 border-b border-border bg-muted px-5 py-4">
                <CircleUser size={40} color="#64748b" />
                <View className="flex-1">
                    <Text className="text-lg font-bold" numberOfLines={1}>{name ?? ''}</Text>
                    <Text className="text-sm text-muted-foreground">{myUser?.Email ?? ''}</Text>
                </View>
            </View>
            <Row icon={CircleUser} title="Edit Profile" onPress={() => navigation.navigate('EditUserProfile')} />
            <Row icon={Fingerprint} title="Unlock with Biometrics" subtitle="Use biometrics to unlock the app"
                toggle={{ value: isBiometryEnabled, onChange: toggleBiometry, disabled: biometryType == null || isBiometryBusy }} />
            <Row icon={Plus} title="Create Team" onPress={() => navigation.navigate('CreateMissionPage')} />
            <Row icon={RefreshCw} title="Switch Teams" onPress={() => navigation.navigate('JoinMissionCodePage')} />
            <Row icon={Users} title="Leave Team" onPress={onLeaveTeam} />
            {isMissionCreator && <Row icon={Trash2} title="Cancel Team" danger onPress={onCancelTeam} />}
            {/* Feedback is a plain mailto: link, which can't carry attachments; logs go through the
                report page, which uploads them to the server (/api/client-log-pack). */}
            <Row icon={TriangleAlert} title="Send Logs / Report a Problem" subtitle="Sends app logs to support"
                onPress={() => navigation.navigate('ReportIssuePage')} />
        </PanelPage>
    );
}
