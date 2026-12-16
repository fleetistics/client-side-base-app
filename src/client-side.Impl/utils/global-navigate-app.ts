import type { NavigatorPages } from '../../navigator/pages-config';
import { navigationRef } from '../../navigator/navigation-ref';
import { LogBox } from 'react-native';

LogBox.ignoreLogs([
    'Non-serializable values were found in the navigation state',
]);
export function GlobalNavigate(name: keyof NavigatorPages, params?: any) {
    if (navigationRef.isReady()) {
        console.log(`[Router] GlobalNavigate -> ${name}`);
        // @ts-ignore
        navigationRef.navigate(name, params);
    } else {
        console.warn(`[Router] GlobalNavigate -> ${name} dropped: navigator not ready`);
    }

}
/** Replaces the whole navigation stack with a single screen (no back to the previous screens). */
export function GlobalNavigateReset(name: keyof NavigatorPages, params?: any) {
    if (navigationRef.isReady()) {
        console.log(`[Router] GlobalNavigateReset -> ${name}`);
        navigationRef.reset({ index: 0, routes: [{ name, params }] } as any);
    } else {
        console.warn(`[Router] GlobalNavigateReset -> ${name} dropped: navigator not ready`);
    }
}
export function GetCurrentRoute() {
    if (navigationRef.isReady()) {
        return navigationRef.getCurrentRoute();
    }
}
