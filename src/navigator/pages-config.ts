import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { FirstChoicePage } from '@/pages/core/first-choice';
import { InitialPage } from '@/pages/test/InitialPage';
import { RootPage } from '@/pages/test/RootPage';
import { EditUserProfile } from '@/pages/user/EditUserProfile';
import { ReportIssuePage } from '@/pages/system/ReportIssuePage';
import { CrashTestPage } from '@/pages/test/CrashTestPage';
import { MapPage } from '@/pages/map/MapPage';
import { HomePage } from '@/pages/map/HomePage';
import { TeamPage } from '@/pages/map/TeamPage';
import { UpdatesPage } from '@/pages/map/UpdatesPage';
import { SettingsPage } from '@/pages/map/SettingsPage';
import { JoinMissionCodePage } from '@/pages/mission/join/join-mission-code';
import { JoinMissionYourInfoPage } from '@/pages/mission/join/join-mission-your-info';
import { CreateMissionPage } from '@/pages/mission/create/create-mission';
import { MissionDetailsPage } from '@/pages/mission/create/mission-details';
import { EditMissionDetailsPage } from '@/pages/mission/edit/edit-mission-details';
import { MissionSettingsPage } from '@/pages/mission/create/mission-settings';

export type NavigatorPages = {
    TfTestingPage: undefined;
    FirstChoicePage: undefined;
    InitialPage: undefined;
    RootPage: undefined;
    EditUserProfile: undefined;
    ReportIssuePage: { issueContext?: string } | undefined;
    CrashTestPage: undefined;
    MainMap: { userId?: number } | undefined;
    EditProfile: undefined;
    JoinSearchParty_UserInfo:undefined;
    JoinSearchParty: { joinKey?: string };
    CreateSearchParty_UserInfo: undefined;
    CreateSearchParty_ShowCode: undefined;
    CreateSearchParty_Details: undefined;
    //InitialSearchParty: undefined;
    UserActiveSearchPartyInfo: undefined;
    HomePage: undefined;
    TeamPage: undefined;
    JoinMissionCodePage: { joinKey?: string } | undefined;
    JoinMissionYourInfoPage: undefined;
    CreateMissionPage: undefined;
    MissionSettingsPage: undefined;
    MissionDetailsPage: undefined;
    EditMissionDetailsPage: undefined;
    UpdatesPage: undefined;
    SettingsPage: undefined;
}

/** Props injected by the navigator into a page registered as a screen. */
export type ScreenProps<T extends keyof NavigatorPages> = NativeStackScreenProps<NavigatorPages, T>;

const corePages: NavigatorItem[] = [

    {
        name: 'FirstChoicePage',
        component: FirstChoicePage
    },
    {
        name: 'InitialPage',
        component: InitialPage
    },
    {
        name: 'RootPage',
        component: RootPage
    },
    {
        name: 'EditUserProfile',
        component: EditUserProfile
    },
    {
        name: 'ReportIssuePage',
        component: ReportIssuePage
    },
    {
        name: 'CrashTestPage',
        component: CrashTestPage
    },
    {
        name: 'MainMap',
        component: MapPage
    },
    { name: 'HomePage', component: HomePage },
    { name: 'TeamPage', component: TeamPage },
    { name: 'UpdatesPage', component: UpdatesPage },
    { name: 'SettingsPage', component: SettingsPage },
    {
        name: 'JoinMissionCodePage',
        component: JoinMissionCodePage
    },
    {
        name: 'JoinMissionYourInfoPage',
        component: JoinMissionYourInfoPage
    },
    {
        name: 'CreateMissionPage',
        component: CreateMissionPage
    },
    {
        name: 'MissionSettingsPage',
        component: MissionSettingsPage
    },
    {
        name: 'MissionDetailsPage',
        component: MissionDetailsPage
    },
    {
        name: 'EditMissionDetailsPage',
        component: EditMissionDetailsPage
    }
];


/** Deep-link paths (blt://join/<joinKey>); the part after the scheme is matched against these. */
export const screensLinks = {
    JoinMissionCodePage: 'join/:joinKey?',
    JoinMissionYourInfoPage: 'join-info'
};

export const appPages: NavigatorItem[] = corePages;

export const appCorePages: NavigatorItem[] = corePages; //.concat(devPages, pgSystem, pgSelectors, pgMap, pgCoreOthers);

export type BaseNavigatorPageProps = {
    title: string,
}
export type NavigatorItem = {
    name?: keyof NavigatorPages,
    component?: any,
    children?: NavigatorItem[];
    options?: any,
    initialParams?: any,
    _description?: string,
    _title?: string,
    _isNotForMenu?: boolean,
    _kbItemKey?: string
};
