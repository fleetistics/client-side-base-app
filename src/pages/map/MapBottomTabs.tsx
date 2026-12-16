import { TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/app.Commons/components/controls/text';
import { House, Map, MessageSquare, Users, type LucideIcon } from '@/components/ui/icons';
import { useColorScheme } from '@/uiColorScheme/useColorScheme';
import { NAV_THEME } from '@/uiColorScheme/constants';
import { useMissionUnreadMessagesCount } from '@/client-side.Commons/services/missions/missionContextService';
import type { NavigatorPages } from '@/navigator/pages-config';

export type MapTabName = 'Home' | 'Map' | 'Team' | 'Updates';

const TABS: { name: MapTabName; icon: LucideIcon; screen: keyof NavigatorPages }[] = [
    { name: 'Home', icon: House, screen: 'HomePage' },
    { name: 'Map', icon: Map, screen: 'MainMap' },
    { name: 'Team', icon: Users, screen: 'TeamPage' },
    { name: 'Updates', icon: MessageSquare, screen: 'UpdatesPage' },
];

export function MapBottomTabs({ activeTab }: { activeTab: MapTabName }) {
    const navigation = useNavigation<any>();
    const insets = useSafeAreaInsets();
    const { colorScheme } = useColorScheme();
    const colors = NAV_THEME[colorScheme].colors;
    const unreadCount = useMissionUnreadMessagesCount();

    return (
        <View
            className="flex-row border-t border-border bg-background pt-3"
            style={{ paddingBottom: Math.max(insets.bottom, 8) + 8, minHeight: 72 + insets.bottom }}
        >
            {TABS.map(({ name, icon: Icon, screen }) => {
                const isActive = activeTab === name;
                const color = isActive ? colors.primary : colors.text;
                const showBadge = name === 'Updates' && unreadCount > 0;
                return (
                    <TouchableOpacity
                        key={name}
                        testID={`tab-${name}`}
                        className="flex-1 items-center gap-1"
                        activeOpacity={0.7}
                        onPress={() => !isActive && navigation.navigate(screen)}
                    >
                        <View className="relative">
                            <Icon size={28} color={color} />
                            {showBadge && (
                                <View className="absolute -top-1 -right-2 h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1">
                                    <Text className="text-[10px] font-bold text-white">{unreadCount > 99 ? '99+' : unreadCount}</Text>
                                </View>
                            )}
                        </View>
                        <Text className="text-xs font-medium" style={{ color }}>{name}</Text>
                    </TouchableOpacity>
                );
            })}
        </View>
    );
}
