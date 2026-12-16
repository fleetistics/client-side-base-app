import { APP_CONFIG } from '@/client-side.Impl/config/app-config';

const BASE_USERS_URL = APP_CONFIG.BASE_API_URL + 'users';
const BASE_TEAM_URL = APP_CONFIG.BASE_API_URL + 'team';
const EMERGENCY_ALERT_URL = BASE_USERS_URL + '/me/emergency-alert';

export const APP_URLS = {
  UPLOAD_URL: APP_CONFIG.BASE_API_URL + "media/upload",
  CLIENT_LOG_PACK_URL: APP_CONFIG.BASE_API_URL + "client-log-pack",
  LOCATION_REPORT_URL: APP_CONFIG.BASE_API_URL + "mobile-gps/location-report",
  BASE_USERS_URL,
  ACTIVE_EMERGENCY_ALERT_URL: BASE_USERS_URL + '/me/active-emergency-alert',
  BASE_TEAM_URL,
  BASE_COMPANY_ADMIN_URL: APP_CONFIG.BASE_API_URL + 'company-admin',
  BASE_MESSAGE_TEMPLATES_URL: APP_CONFIG.BASE_API_URL + 'admin/message-templates',
  EMERGENCY_ALERT_URL,
  COMPLETE_EMERGENCY_ALERT_URL: EMERGENCY_ALERT_URL + '/complete',
  /** POST - creates an alert on behalf of another user of the same company. */
  createUserEmergencyAlertUrl: (userId: number) => BASE_USERS_URL + `/${userId}/emergency-alert`,
  /** POST - completes the active alert of another user of the same company. */
  completeUserEmergencyAlertUrl: (userId: number) => BASE_USERS_URL + `/${userId}/emergency-alert/complete`,
};