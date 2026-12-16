import { Image, Linking, TouchableOpacity, View } from 'react-native';
import { Text } from '@/app.Commons/components/controls/text';
import { Copy, Crosshair, MapPin, MessageSquare, Phone, Triangle, X } from '@/components/ui/icons';
import { copyToClipboard } from './copy-to-clipboard';
import { MapUtils } from '@/app.Commons/helpers/map-utils';

export const AVATAR_COLORS = ['#4caf50', '#2196f3', '#ff9800', '#9c27b0', '#e53935', '#00bcd4', '#ff5722', '#607d8b'];

function initials(name: string): string {
    const parts = name.trim().split(/\s+/);
    return (parts.length >= 2 ? parts[0][0] + parts[parts.length - 1][0] : name[0] ?? '?').toUpperCase();
}

function formatCoords(lat: number, lng: number): string {
    return `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lng).toFixed(4)}° ${lng >= 0 ? 'E' : 'W'}`;
}

/** lastUpdate is a unix timestamp in seconds. */
function formatLastUpdate(lastUpdate: number): string {
    const interval = Math.max(0, Math.floor(Date.now() / 1000 - lastUpdate));
    if (interval < 15) return 'Last update: just now';
    if (interval < 60) return `Last update: ${interval} s ago`;
    const min = Math.floor(interval / 60);
    if (min < 60) return `Last update: ${min} min ago`;
    const hours = Math.floor(min / 60);
    if (hours < 24) return `Last update: ${hours} h ago`;
    return `Last update: ${Math.floor(hours / 24)} d ago`;
}

export type MarkerPopupData = {
    userId: number;
    name: string;
    lat: number;
    lng: number;
    lastUpdate?: number;
    phone?: string;
    avatarPreviewUrl?: string;
    avatarUrl?: string;
    /** The current user's own marker: no call / message / target actions. */
    isCurUser?: boolean;
    isPrimaryTarget?: boolean;
};

type Props = {
    data: MarkerPopupData;
    onClose: () => void;
    onMessage: () => void;
    onSetPrimaryTarget: () => void;
    onPreviewAvatar: (url: string) => void;
    /** Centers the map on this marker. */
    onCenter: () => void;
};

/** Card shown at the bottom of the map for a tapped marker (migrated from pssp main-map markerPopup). */
export function MapMarkerPopup({ data, onClose, onMessage, onSetPrimaryTarget, onPreviewAvatar, onCenter }: Props) {
    const coords = formatCoords(data.lat, data.lng);
    const avatarColor = AVATAR_COLORS[data.userId % AVATAR_COLORS.length];
    const callPhone = () => data.phone && Linking.openURL(`tel:${data.phone}`);
    /** Opens the location in the device's default maps app. */
    const openInMaps = () => Linking.openURL(MapUtils.GetOpenInMapsUrl(data.lat, data.lng, data.name));

    return (
        <View className="absolute bottom-4 left-3 right-3 gap-3 rounded-2xl bg-card p-4 shadow-lg" style={{ elevation: 10, zIndex: 20 }}>
            <View className="flex-row items-center gap-3">
                {data.avatarPreviewUrl ? (
                    <TouchableOpacity activeOpacity={0.8} onPress={() => data.avatarUrl && onPreviewAvatar(data.avatarUrl)}>
                        <Image source={{ uri: data.avatarPreviewUrl }} className="h-12 w-12 rounded-full" />
                    </TouchableOpacity>
                ) : (
                    <View className="h-12 w-12 items-center justify-center rounded-full" style={{ backgroundColor: avatarColor }}>
                        <Text className="text-base font-bold text-white">{initials(data.name)}</Text>
                    </View>
                )}
                <View className="flex-1 gap-1">
                    <Text className="text-base font-bold" numberOfLines={1}>{data.name}</Text>
                    <View className="self-start rounded bg-green-600 px-1.5 py-0.5">
                        <Text className="text-[10px] font-bold tracking-wide text-white">ACTIVE</Text>
                    </View>
                </View>
                <TouchableOpacity testID="popup-close" className="p-2" hitSlop={12} onPress={onClose}>
                    <X size={20} color="#6b7280" />
                </TouchableOpacity>
            </View>

            {!!data.phone && (
                <View className="flex-row items-center gap-2 rounded-xl bg-muted px-3 py-2.5">
                    <Phone size={18} color="#1976d2" />
                    <Text className="flex-1 text-sm font-medium">{data.phone}</Text>
                    <TouchableOpacity className="h-9 w-9 items-center justify-center rounded-lg bg-card" onPress={callPhone}>
                        <Phone size={16} color="#6b7280" />
                    </TouchableOpacity>
                    <TouchableOpacity className="h-9 w-9 items-center justify-center rounded-lg bg-card" onPress={() => copyToClipboard(data.phone!, 'Phone')}>
                        <Copy size={16} color="#6b7280" />
                    </TouchableOpacity>
                </View>
            )}

            <View className="flex-row items-center gap-2 rounded-xl bg-muted px-3 py-2.5">
                <TouchableOpacity testID="popup-center" className="p-1" hitSlop={8} onPress={onCenter}>
                    <Crosshair size={20} color="#e53935" />
                </TouchableOpacity>
                <TouchableOpacity className="flex-1" onPress={openInMaps}>
                    <Text className="text-sm font-medium">{coords}</Text>
                </TouchableOpacity>
                <TouchableOpacity testID="popup-open-in-maps" className="h-9 w-9 items-center justify-center rounded-lg bg-card" onPress={openInMaps}>
                    <MapPin size={16} color="#6b7280" />
                </TouchableOpacity>
                <TouchableOpacity className="h-9 w-9 items-center justify-center rounded-lg bg-card" onPress={() => copyToClipboard(coords, 'Coordinates')}>
                    <Copy size={16} color="#6b7280" />
                </TouchableOpacity>
            </View>

            {!!data.lastUpdate && <Text className="-mt-1 text-xs text-muted-foreground">{formatLastUpdate(data.lastUpdate)}</Text>}

            {!data.isCurUser && (
                <>
                    <View className="flex-row gap-2.5">
                        <TouchableOpacity testID="popup-call" className="flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-blue-700 py-3.5" onPress={callPhone}>
                            <Phone size={18} color="#fff" />
                            <Text className="text-sm font-bold tracking-wide text-white">CALL</Text>
                        </TouchableOpacity>
                        <TouchableOpacity testID="popup-message" className="flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-green-800 py-3.5" onPress={onMessage}>
                            <MessageSquare size={18} color="#fff" />
                            <Text className="text-sm font-bold tracking-wide text-white">MESSAGE</Text>
                        </TouchableOpacity>
                    </View>
                    <TouchableOpacity testID="popup-target" className="flex-row items-center justify-center gap-2 rounded-xl border border-border py-3" onPress={onSetPrimaryTarget}>
                        <Triangle size={15} color="#6b7280" />
                        <Text className="text-[13px] font-semibold tracking-wide">{data.isPrimaryTarget ? 'REMOVE PRIMARY TARGET' : 'SET AS PRIMARY TARGET'}</Text>
                    </TouchableOpacity>
                </>
            )}
        </View>
    );
}
