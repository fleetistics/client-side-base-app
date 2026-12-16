import { LocationService } from "@/app.Commons/services/location/location-service";
import { IPrivateModeChangeListener, myUserLocationPrivacyApi, SetPrivateModeChangeListener } from "@/client-side.Commons/dataLayer/api/user/myUserLocationPrivacyApi";
import { store } from "@/client-side.Commons/dataLayer/core/store";
import { UserSessionContext } from "@/client-side.Commons/userSession/userSessionContext";

export class LocationReportEnabledManager implements IPrivateModeChangeListener {
    public static GetInstance(): LocationReportEnabledManager {
        return this._instance ??= new LocationReportEnabledManager();
    }
    public async Init(): Promise<boolean> {
        const privacyRequest = store.dispatch(myUserLocationPrivacyApi.endpoints.getMyUserLocationPrivacy.initiate());
        try {
            const privacy = await privacyRequest.unwrap();
            this.mIsPrivateMode = (privacy?.PrivacyMode ?? 0) > 0;
            console.log(`LocationReportEnabledManager.Init mIsPrivateMode:`, this.mIsPrivateMode);
            SetPrivateModeChangeListener(this);
            return this.shouldDeviceReportLocation();
        } finally {
            // The values are held by this instance now; don't keep the queries subscribed.
            privacyRequest.unsubscribe();
        }
    }

    private constructor() {}

    protected shouldDeviceReportLocation(): boolean {
        return !this.mIsPrivateMode && UserSessionContext.HasCompany;
        //return !this.mIsPrivateMode && (this.mIsReportEnabled || StaticAppSettings.getBoolAppSettings(AppUserSettingsEnum.doReportLocationWithoutCompany, false) );
    }

    public SetPrivateMode(isPrivate: boolean): void {
        console.log(`LocationReportEnabledManager.SetPrivateMode this.mIsPrivateMode ${this.mIsPrivateMode} called with isPrivate:`, isPrivate);
        this.mIsPrivateMode = isPrivate;
        LocationService.GetInstance().UpdateLocationReportState(this.shouldDeviceReportLocation(), false);
    }
    public async UpdateReportStatus(): Promise<void> {
        LocationService.GetInstance().UpdateLocationReportState(this.shouldDeviceReportLocation(), false);
    }
    public async RestartLocationAuthAndUpdateReportStatus(): Promise<void> {
        LocationService.GetInstance().UpdateLocationReportState(this.shouldDeviceReportLocation(), true);
    }

    private mIsPrivateMode = false;

    private static _instance: LocationReportEnabledManager | undefined;
}
