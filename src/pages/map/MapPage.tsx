import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Image, Keyboard, Modal, TextInput, TouchableOpacity, View } from 'react-native';
import MapView, { MapMarker, MapType, Region } from 'react-native-maps';
import { useColorScheme } from '@/uiColorScheme/useColorScheme';
import { NAV_THEME } from '@/uiColorScheme/constants';
import { mapDarkModeStyle } from '@/uiColorScheme/dark-map-style';
import { useLatestGPSLocation } from '@/app.Commons/dataLayer/api/other/locationApi';
import { useGetStringAppSettings } from '@/client-side.Commons/dataLayer/api/appSettingsApi';
import { MapUtils } from '@/app.Commons/helpers/map-utils';
import { useGetMyUser } from '@/client-side.Commons/dataLayer/api/user/myUserApi';
import { PRIVACY_ENTITY_KEY, useGetMyUserPrivacyMode, usePatchMyUserLocationPrivacy } from '@/client-side.Commons/dataLayer/api/user/myUserLocationPrivacyApi';
import { useCompleteMyEmergencyAlert, useCreateMyEmergencyAlert, useMyActiveEmergencyAlert } from '@/client-side.Commons/dataLayer/api/user/myUserEmergencyAlertApi';
import { useOutboxStatus } from '@/client-side.Commons/dataLayer/outbox/outboxHooks';
import { UserMapMarker } from '@/app.Commons/components/map/user-map-marker';
import { Button } from '@/app.Commons/components/controls/button';
import { Text } from '@/app.Commons/components/controls/text';
import { isE2EMode, E2E_MOCK_LOCATION } from '@/app.Commons/testSupport/e2e-mode';
import { AppUserSettingsEnum } from '@/app.Commons/configs/user-settings-enum';
import { MissionContextService, useMissionMapItems, useMissionMembers, useMissionPrimartTarget } from '@/client-side.Commons/services/missions/missionContextService';
import { useAssignPrimaryTargetUserMutation, useGetActiveMissionQuery } from '@/client-side.Commons/dataLayer/api/company/missionApi';
import { GlobalToast } from '@/client-side.Commons/lib/global-toast';
import { Crosshair, Eye, EyeOff, Mail, RefreshCw, Search, Tag, Triangle, TriangleAlert, Users, type LucideIcon } from '@/components/ui/icons';
import type { ScreenProps } from '@/navigator/pages-config';
import { MapBottomTabs } from './MapBottomTabs';
import { MapHeader } from './MapHeader';
import { AVATAR_COLORS, MapMarkerPopup, type MarkerPopupData } from './MapMarkerPopup';
import { ShareUpdateModal } from './ShareUpdateModal';
import { ShowApiError } from '@/client-side.Commons/lib/show-api-error';
import { MissionPrimaryTargetUserStatus } from '@/client-side.Commons/dataLayer/model/mission/mission-const';
import type { MissionPrimaryTargetUserDto } from '@/client-side.Commons/dataLayer/open-api';

// Approximate heights (dp) of the marker popup, used to keep the focused marker visible above it.
/** Zoom level at which roughly 200 m of ground spans the phone screen width. */
const MY_LOCATION_ZOOM = 17.75;
/** Radius (m) shown around the user when the aim button is pressed. */
const AIM_RADIUS_M = 1000;
const METERS_PER_DEGREE = 111320;
const POPUP_HEIGHT_DP = 300;
const POPUP_HEIGHT_REDUCED_DP = 210;
const FIT_PADDING = { top: 90, bottom: 90, left: 40, right: 40 };

type Selected = { userId: number; isCurUser?: boolean };
/** undefined = message modal closed, null = broadcast to everyone, object = a single user. */
type MessageTarget = { id: number; name: string } | null | undefined;

/** Icon that spins continuously - shown on a button while its server request is in flight. */
function RotatingIcon({ icon: Icon, size, color }: { icon: LucideIcon; size: number; color: string }) {
    const rotation = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        const loop = Animated.loop(Animated.timing(rotation, { toValue: 1, duration: 800, easing: Easing.linear, useNativeDriver: true }));
        loop.start();
        return () => loop.stop();
    }, [rotation]);
    const rotate = rotation.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
    return (
        <Animated.View style={{ transform: [{ rotate }] }}>
            <Icon size={size} color={color} />
        </Animated.View>
    );
}

function MapActionButton({ testID, onPress, active, activeBorder = 'border-foreground', children }: {
    testID: string; onPress: () => void; active?: boolean; activeBorder?: string; children: React.ReactNode;
}) {
    return (
        <TouchableOpacity
            testID={testID}
            className={`h-11 w-11 items-center justify-center rounded-xl border-2 bg-white shadow ${active ? activeBorder : 'border-transparent'}`}
            style={{ elevation: 3 }}
            activeOpacity={0.8}
            onPress={onPress}
        >
            {children}
        </TouchableOpacity>
    );
}

export function MapPage({ navigation, route }: ScreenProps<'MainMap'>) {
    const wasCenteredOnceRef = useRef(false);
    const wasFittedOnceRef = useRef(false);
    const { colorScheme, isDarkColorScheme } = useColorScheme();
    const latestLocation = useLatestGPSLocation();
    const { data: myUserData } = useGetMyUser();
    const mapRef = useRef<MapView>(null);

    // Timestamp of the last marker tap: on some platforms/providers the map's own onPress also fires for a marker tap and would close the popup it just opened.
    const lastMarkerPressRef = useRef(0);
    const selectMarker = (sel: Selected) => {
        lastMarkerPressRef.current = Date.now();
        setSearchQuery('');
        setSelected(sel);
    };
    const markerRefs = useRef<Map<number, MapMarker>>(new Map());
    const [selected, setSelected] = useState<Selected | null>(null);
    const [messageTarget, setMessageTarget] = useState<MessageTarget>(undefined);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const mapItems = useMissionMapItems();
    const members = useMissionMembers();
    const primaryTarget = useMissionPrimartTarget();
    const { data: activeFullMission } = useGetActiveMissionQuery();
    const missionId = activeFullMission?.Mission?.Id;
    const myUserId = myUserData?.Id;
    // The current user is drawn from the local GPS fix ("You"), so drop their own server-side item.
    const teamMapItems = useMemo(() => mapItems.filter((i) => i.UserId !== myUserId), [mapItems, myUserId]);

    const [searchQuery, setSearchQuery] = useState('');
    const searchResults = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return [];
        return members.filter(({ User: u }) =>
            [u.FirstName, u.LastName].filter(Boolean).join(' ').toLowerCase().includes(q)
            || u.DisplayName?.toLowerCase().includes(q) || u.UserName?.toLowerCase().includes(q) || u.Phone?.toLowerCase().includes(q));
    }, [members, searchQuery]);

    /**
     * Zooms to a location so that it ends up in the part of the map NOT covered by the bottom popup:
     * the camera centre is moved south by half the popup height (converted from dp to degrees at the target zoom).
     */
    const focusOnLocation = (lat: number, lng: number, isCurUser: boolean) => {
        const zoom = isCurUser ? MY_LOCATION_ZOOM : 15;
        const popupHeightDp = isCurUser ? POPUP_HEIGHT_REDUCED_DP : POPUP_HEIGHT_DP;
        const metersPerDp = (156543.03392 * Math.cos((lat * Math.PI) / 180)) / Math.pow(2, zoom);
        const latOffset = (popupHeightDp / 2 * metersPerDp) / 111320;
        // Short delay: a just-dismissed keyboard resizes the map, which would shift the camera centre mid-animation.
        setTimeout(() => mapRef.current?.animateCamera({ center: { latitude: lat - latOffset, longitude: lng }, zoom }, { duration: 400 }), 150);
    };

    /** Zooms to the member and opens their popup (same as arriving with a userId param). */
    const focusOnUser = (userId: number) => {
        setSearchQuery('');
        Keyboard.dismiss();
        if (userId === myUserId) {
            if (latestLocation?.Lat != null && latestLocation?.Lng != null) {
                focusOnLocation(latestLocation.Lat, latestLocation.Lng, true);
                setSelected({ userId, isCurUser: true });
                return;
            }
        } else {
            const item = teamMapItems.find((i) => i.UserId === userId);
            if (item) {
                focusOnLocation(item.Latitude, item.Longitude, false);
                setSelected({ userId });
                return;
            }
        }
        GlobalToast.ShowError('Location not available for the selected user.');
    };

    const regionChangeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [isMarkerLabelVisible, setIsMarkerLabelVisible] = useState(true);
    const [showMarkerTriangle, setShowMarkerTriangle] = useState(false); // e2e debug override
    const [showMarkerAlert, setShowMarkerAlert] = useState(false); // e2e debug override
    const [showsMyLocationButton, setShowsMyLocationButton] = useState(true);
    const [isMapReady, setIsMapReady] = useState(false);
    const [mapZoomedState, setMapZoomedState] = useState(false);
    const mapType = useGetStringAppSettings(AppUserSettingsEnum.mapType, 'hybrid').data as MapType;
    const mapZoomedType = useGetStringAppSettings(AppUserSettingsEnum.mapZoomedType, 'satellite').data as MapType;

    const { data: isPrivacyModeOn } = useGetMyUserPrivacyMode();
    const patchPrivacy = usePatchMyUserLocationPrivacy();
    const privacySync = useOutboxStatus(PRIVACY_ENTITY_KEY);
    const togglePrivacyMode = () => {
        patchPrivacy({ PrivacyMode: isPrivacyModeOn ? 0 : 1 });
        GlobalToast.ShowSuccess(isPrivacyModeOn ? 'You are visible' : 'You are not visible');
    };
    // Offline-first: the mode is already in effect on this device; this only says whether the server has it.
    const privacyNotSynced = privacySync.failed || privacySync.isPending;

    const { data: myActiveAlert } = useMyActiveEmergencyAlert();
    const hasMyAlert = !!myActiveAlert;
    const [createAlert, { isLoading: isCreatingAlert }] = useCreateMyEmergencyAlert();
    const [completeAlert, { isLoading: isCompletingAlert }] = useCompleteMyEmergencyAlert();
    const isAlertUpdating = isCreatingAlert || isCompletingAlert;
    const [assignPrimaryTarget, { isLoading: isUpdatingTarget }] = useAssignPrimaryTargetUserMutation();
    const isMyPrimaryTarget = myUserId != null && primaryTarget?.TargetUserId === myUserId;

    const handleAlert = async () => {
        if (isAlertUpdating) return;
        const location = { latitude: latestLocation?.Lat ?? undefined, longitude: latestLocation?.Lng ?? undefined };
        try {
            await (hasMyAlert ? completeAlert(location) : createAlert(location)).unwrap();
        } catch (e) {
            ShowApiError(e, hasMyAlert ? "Couldn't cancel the alert" : "Couldn't send the alert");
        }
    };

    /**
     * The assignment as the server will answer it, shown until the answer arrives: Active with the target, or
     * Cancelled with no TargetUserId when the target is removed.
     */
    const optimisticPrimaryTarget = (userId: number | undefined): MissionPrimaryTargetUserDto => ({
        TargetUserId: userId,
        UpdatedByUserId: myUserId ?? undefined,
        StatusId: userId == null ? MissionPrimaryTargetUserStatus.Cancelled : MissionPrimaryTargetUserStatus.Active,
        LatestUpdate: Math.floor(Date.now() / 1000),
    });

    /** Assigns the user as primary target, or removes the current target when `userId` is undefined. */
    const setPrimaryTarget = async (userId: number | undefined) => {
        if (missionId == null) return;
        // Optimistic: update the mission context right away; undone below if the server refuses.
        const previousTarget = primaryTarget;
        MissionContextService.SetPrimaryTarget(optimisticPrimaryTarget(userId));
        try {
            await assignPrimaryTarget({ missionId, body: userId == null ? {} : { TargetUserId: userId } }).unwrap();
            setSelected(null);
        } catch (e) {
            MissionContextService.SetPrimaryTarget(previousTarget ?? optimisticPrimaryTarget(undefined));
            ShowApiError(e, "Couldn't change the primary target");
        }
    };

    /** Centers and zooms the map on the current user's own GPS position. */
    const centerOnMe = () => {
        if (latestLocation?.Lat == null || latestLocation?.Lng == null) {
            GlobalToast.ShowError('Your location is not available yet.');
            return;
        }
        // A square region 2 km across: the narrower screen dimension (width in portrait) then shows a 1 km radius around the user.
        mapRef.current?.animateToRegion({
            latitude: latestLocation.Lat, longitude: latestLocation.Lng,
            latitudeDelta: AIM_RADIUS_M * 2 / METERS_PER_DEGREE,
            longitudeDelta: AIM_RADIUS_M * 2 / (METERS_PER_DEGREE * Math.max(Math.cos((latestLocation.Lat * Math.PI) / 180), 0.01)),
        }, 400);
    };

    const fitToTeam = () => {
        const coords = teamMapItems.map((i) => ({ latitude: i.Latitude, longitude: i.Longitude }));
        if (!isPrivacyModeOn && latestLocation?.Lat != null && latestLocation?.Lng != null) {
            coords.push({ latitude: latestLocation.Lat, longitude: latestLocation.Lng });
        }
        if (coords.length > 0) mapRef.current?.fitToCoordinates(coords, { edgePadding: FIT_PADDING });
    };

    // Initial camera, once: fit the current user and all team members when team locations are already known,
    // otherwise center on the user (the effect below then fits the team once its positions arrive).
    useEffect(() => {
        if (wasCenteredOnceRef.current || !isMapReady) return;
        if (latestLocation?.Lat == null || latestLocation?.Lng == null) return;
        wasCenteredOnceRef.current = true;
        if (teamMapItems.length > 0 && route.params?.userId == null) {
            wasFittedOnceRef.current = true;
            fitToTeam();
            return;
        }
        console.log(`[MAP] animateCamera to ${latestLocation.Lat},${latestLocation.Lng} zoom 15`);
        mapRef.current?.animateCamera({
            center: { latitude: latestLocation.Lat, longitude: latestLocation.Lng },
            zoom: 15,
        });
    }, [latestLocation, isMapReady, mapItems]);

    // Fit all members into view once, when the team's positions first arrive (skipped when a user is to be focused).
    useEffect(() => {
        if (wasFittedOnceRef.current || !isMapReady || route.params?.userId != null || teamMapItems.length === 0) return;
        wasFittedOnceRef.current = true;
        fitToTeam();
    }, [isMapReady, teamMapItems, route.params?.userId]);

    // Navigated here with a target userId (e.g. "Find on Map" on the team page): zoom to that user and open the popup.
    useEffect(() => {
        const userId = route.params?.userId;
        if (userId == null || !isMapReady) return;
        const done = () => navigation.setParams({ userId: undefined });
        if (userId === myUserId) {
            if (latestLocation?.Lat != null && latestLocation?.Lng != null) {
                focusOnLocation(latestLocation.Lat, latestLocation.Lng, true);
                setSelected({ userId, isCurUser: true });
            } else GlobalToast.ShowError('Location not available for the selected user.');
            done();
            return;
        }
        const item = teamMapItems.find((i) => i.UserId === userId);
        if (item) {
            focusOnLocation(item.Latitude, item.Longitude, false);
            setSelected({ userId });
            done();
        } else if (members.some((m) => m.User.Id === userId)) {
            // members are loaded but this one has no visible position
            GlobalToast.ShowError('Location not available for the selected user.');
            done();
        }
    }, [route.params?.userId, isMapReady, teamMapItems, members, myUserId, latestLocation]);

    // Popup content is derived from live data, so it follows position / member updates.
    const popup: MarkerPopupData | null = useMemo(() => {
        if (!selected) return null;
        if (selected.isCurUser) {
            if (latestLocation?.Lat == null || latestLocation?.Lng == null) return null;
            const u = myUserData;
            const name = u?.DisplayName || [u?.FirstName, u?.LastName].filter(Boolean).join(' ') || 'You';
            return {
                userId: selected.userId, name: `${name} (You)`, lat: latestLocation.Lat, lng: latestLocation.Lng,
                phone: u?.Phone, avatarPreviewUrl: u?.AvatarImage?.PreviewUrl ?? undefined, avatarUrl: u?.AvatarImage?.Url ?? undefined,
                isCurUser: true,
            };
        }
        const item = teamMapItems.find((i) => i.UserId === selected.userId);
        if (!item) return null;
        const u = members.find((m) => m.User.Id === selected.userId)?.User;
        const fullName = [u?.FirstName, u?.LastName].filter(Boolean).join(' ');
        return {
            userId: item.UserId, name: u?.DisplayName || fullName || item.Label, lat: item.Latitude, lng: item.Longitude,
            lastUpdate: item.LatestOnMapUpdate, phone: u?.Phone,
            avatarPreviewUrl: u?.AvatarImage?.PreviewUrl ?? undefined, avatarUrl: u?.AvatarImage?.Url ?? undefined,
            isPrimaryTarget: item.HasFocus,
        };
    }, [selected, teamMapItems, members, latestLocation, myUserData]);

    return (
        <View className="flex-1 bg-background">
            <MapHeader />
            <View className="flex-1">
                <View className="absolute left-3 right-[68px] top-3 z-10 flex-row items-center gap-2 rounded-xl bg-white px-2.5 py-2 shadow" style={{ elevation: 4 }}>
                    <Search size={18} color="rgba(0,0,0,0.4)" />
                    <TextInput
                        testID="member-search"
                        className="flex-1 p-0 text-sm text-neutral-900"
                        placeholder="Search members..."
                        placeholderTextColor="rgba(0,0,0,0.4)"
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                    />
                    <View className="flex-row items-center gap-1">
                        <Users size={14} color="#555" />
                        <Text className="text-[13px] font-semibold text-neutral-600">{members.length}</Text>
                    </View>
                </View>
                {searchResults.length > 0 && (
                    <View className="absolute left-3 right-[68px] top-16 z-20 overflow-hidden rounded-xl bg-white shadow-lg" style={{ elevation: 8 }}>
                        {searchResults.map(({ User: u }, i) => {
                            const name = u.DisplayName || [u.FirstName, u.LastName].filter(Boolean).join(' ') || u.UserName || `User ${u.Id}`;
                            return (
                                <TouchableOpacity
                                    key={u.Id}
                                    testID={`search-result-${u.Id}`}
                                    className={`flex-row items-center gap-2.5 px-3.5 py-3 ${i < searchResults.length - 1 ? 'border-b border-black/10' : ''}`}
                                    onPress={() => u.Id != null && focusOnUser(u.Id)}
                                >
                                    <View className="h-3 w-3 rounded-full" style={{ backgroundColor: AVATAR_COLORS[(u.Id ?? 0) % AVATAR_COLORS.length] }} />
                                    <Text className="flex-1 text-sm font-semibold text-neutral-900" numberOfLines={1}>{name}{u.Id === myUserId ? ' (You)' : ''}</Text>
                                    {!!u.Phone && <Text className="text-xs text-neutral-500">{u.Phone}</Text>}
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                )}
                <View className="absolute right-3 top-3 z-10 gap-2">
                    <MapActionButton testID="toggle-label" onPress={() => setIsMarkerLabelVisible((p) => !p)}>
                        <Tag size={20} color="#333" />
                    </MapActionButton>
                    <MapActionButton testID="toggle-privacy" onPress={togglePrivacyMode} active={!!isPrivacyModeOn} activeBorder="border-red-600">
                        {isPrivacyModeOn ? <EyeOff size={20} color="#333" /> : <Eye size={20} color="#333" />}
                        {privacyNotSynced && <View className="absolute right-1 top-1 h-2 w-2 rounded-full bg-amber-500" />}
                    </MapActionButton>
                    <MapActionButton testID="toggle-target" onPress={() => myUserId != null && !isUpdatingTarget && setPrimaryTarget(isMyPrimaryTarget ? undefined : myUserId)} active={isMyPrimaryTarget}>
                        {isUpdatingTarget ? <RotatingIcon icon={RefreshCw} size={20} color="#333" /> : <Triangle size={20} color="#333" />}
                    </MapActionButton>
                    <MapActionButton testID="toggle-alert-real" onPress={handleAlert} active={hasMyAlert} activeBorder="border-red-600">
                        {isAlertUpdating ? <ActivityIndicator size="small" color="#e53935" /> : <TriangleAlert size={20} color="#e53935" />}
                    </MapActionButton>
                    <MapActionButton testID="message-all" onPress={() => setMessageTarget(null)}>
                        <Mail size={20} color="#333" />
                    </MapActionButton>
                    {/* hidden while a popup is open: the popup has its own centre button and the close X sits in this spot */}
                    {!popup && (
                        <MapActionButton testID="center-me" onPress={centerOnMe}>
                            <Crosshair size={20} color="#333" />
                        </MapActionButton>
                    )}
                </View>
                {isE2EMode() && (
                    <>
                        <Button testID="toggle-triangle" className="absolute left-3 top-3 z-10" variant={showMarkerTriangle ? 'destructive' : 'secondary'} onPress={() => setShowMarkerTriangle((p) => !p)}>
                            <Text>{showMarkerTriangle ? 'Triangle: On' : 'Triangle: Off'}</Text>
                        </Button>
                        <Button testID="toggle-alert" className="absolute left-3 top-16 z-10" variant={showMarkerAlert ? 'destructive' : 'secondary'} onPress={() => setShowMarkerAlert((p) => !p)}>
                            <Text>{showMarkerAlert ? 'Alert: On' : 'Alert: Off'}</Text>
                        </Button>
                    </>
                )}
                <MapView
                    ref={mapRef}
                    style={{ flex: 1 }}
                    userInterfaceStyle={isDarkColorScheme ? 'dark' : 'light'}
                    customMapStyle={isDarkColorScheme ? mapDarkModeStyle : []}
                    showsMyLocationButton={showsMyLocationButton}
                    onMapReady={() => { console.log('[MAP] onMapReady'); setShowsMyLocationButton(false); setIsMapReady(true); }}
                    onRegionChangeComplete={(reg: Region) => console.log(`[MAP] region now lat=${reg.latitude.toFixed(5)} lng=${reg.longitude.toFixed(5)} latDelta=${reg.latitudeDelta.toFixed(5)}`)}
                    onPress={() => {
                        if (Date.now() - lastMarkerPressRef.current < 500) return;
                        setSelected(null); setSearchQuery(''); Keyboard.dismiss();
                    }}
                    toolbarEnabled={false}
                    moveOnMarkerPress={false}
                    showsCompass={false}
                    showsUserLocation={false}
                    followsUserLocation={false}
                    // "none" is meant to drop all base tiles on Android for deterministic Detox
                    // screenshot diffs, but in practice the Google Maps SDK's newer map renderer
                    // still loads real tiles underneath regardless (a known upstream limitation,
                    // confirmed via logcat: the "none" prop value is what's actually being passed
                    // on every render) — kept anyway since it's harmless and may start working on
                    // a renderer/SDK version where it isn't broken. e2e/mapMarkerRedraw.test.ts
                    // works around this by settling long enough for real tile loads to finish
                    // rather than depending on the background being static.
                    mapType={isE2EMode() ? 'none' : (mapZoomedState ? mapZoomedType : mapType)}
                    initialRegion={isE2EMode() ? {
                        latitude: E2E_MOCK_LOCATION.Lat, longitude: E2E_MOCK_LOCATION.Lng,
                        latitudeDelta: 0.01, longitudeDelta: 0.01,
                    } : undefined}
                    rotateEnabled={true}
                    pitchEnabled={false}
                    scrollEnabled={true}
                    zoomEnabled={true}
                    loadingEnabled={true}
                    loadingIndicatorColor={NAV_THEME[colorScheme].colors.primary}
                    loadingBackgroundColor={NAV_THEME[colorScheme].colors.background}
                    onRegionChange={(reg: Region) => {
                        if (regionChangeTimer.current) clearTimeout(regionChangeTimer.current);
                        regionChangeTimer.current = setTimeout(() => {
                            try {
                                if (colorScheme != 'dark' && (reg.latitudeDelta < MapUtils.MaxLatitudeDeltaForType) != mapZoomedState) {
                                    setMapZoomedState(reg.latitudeDelta < MapUtils.MaxLatitudeDeltaForType);
                                }
                            } catch (error) {
                                console.error('Error in onRegionChange:', error);
                            }
                        }, 300);
                    }}
                >
                    {!isPrivacyModeOn && latestLocation?.Lat != null && latestLocation?.Lng != null && (
                        <UserMapMarker
                            key={myUserId}
                            ref={(ref) => {
                                if (myUserId != null) {
                                    if (ref) markerRefs.current.set(myUserId, ref);
                                    else markerRefs.current.delete(myUserId);
                                }
                            }}
                            color={"green"}
                            lat={latestLocation.Lat}
                            lng={latestLocation.Lng}
                            showLabel={isMarkerLabelVisible}
                            label="You"
                            showTriangle={isMyPrimaryTarget || showMarkerTriangle}
                            showAlert={hasMyAlert || showMarkerAlert}
                            onPress={() => myUserId != null && selectMarker({ userId: myUserId, isCurUser: true })}
                        />
                    )}
                    {teamMapItems.map(loc => (
                        <UserMapMarker
                            key={loc.UserId}
                            color={loc.Color ?? "blue"}
                            lat={loc.Latitude}
                            lng={loc.Longitude}
                            ref={(ref) => {
                                if (ref) markerRefs.current.set(loc.UserId, ref);
                                else markerRefs.current.delete(loc.UserId);
                            }}
                            showLabel={isMarkerLabelVisible}
                            showTriangle={loc.HasFocus}
                            showAlert={loc.HasAlert}
                            label={loc.Label}
                            onPress={() => selectMarker({ userId: loc.UserId })}
                        />
                    ))}
                </MapView>

                {!!popup && (
                    <MapMarkerPopup
                        data={popup}
                        onClose={() => setSelected(null)}
                        onMessage={() => setMessageTarget({ id: popup.userId, name: popup.name })}
                        onSetPrimaryTarget={() => setPrimaryTarget(popup.isPrimaryTarget || (popup.isCurUser && isMyPrimaryTarget) ? undefined : popup.userId)}
                        onPreviewAvatar={setPreviewUrl}
                        onCenter={() => focusOnLocation(popup.lat, popup.lng, !!popup.isCurUser)}
                    />
                )}

                {hasMyAlert && !popup && (
                    <View className="absolute bottom-3 left-[5%] right-[5%] flex-row items-center gap-2.5 rounded-xl bg-red-600 px-4 py-3" style={{ elevation: 6 }}>
                        <TriangleAlert size={18} color="#fff" />
                        <Text className="flex-1 text-sm font-semibold text-white">Your emergency alert is active</Text>
                        <TouchableOpacity testID="cancel-alert" className="rounded-md border border-white/70 px-3.5 py-1.5" onPress={handleAlert}>
                            <Text className="text-[13px] font-bold text-white">Cancel</Text>
                        </TouchableOpacity>
                    </View>
                )}
            </View>

            <ShareUpdateModal
                visible={messageTarget !== undefined}
                onClose={() => { setMessageTarget(undefined); setSelected(null); }}
                toUser={messageTarget ?? undefined}
            />
            <Modal visible={!!previewUrl} transparent animationType="fade" onRequestClose={() => setPreviewUrl(null)}>
                <TouchableOpacity className="flex-1 items-center justify-center bg-black/90" activeOpacity={1} onPress={() => setPreviewUrl(null)}>
                    <Image source={{ uri: previewUrl! }} className="h-3/4 w-[92%]" resizeMode="contain" />
                </TouchableOpacity>
            </Modal>

            <MapBottomTabs activeTab="Map" />
            {/* react-native-maps renders Marker children into an off-screen native snapshot
                target that Espresso/Detox element matchers can't traverse, so a testID inside
                UserMapMarker itself is unreachable from e2e tests. This plain sibling view gives
                Detox something real to wait on for "map + marker have rendered". */}
            {isE2EMode() && isMapReady && !isPrivacyModeOn && latestLocation?.Lat != null && (
                <View testID="map-marker-ready" style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }} />
            )}
        </View>
    );
}
