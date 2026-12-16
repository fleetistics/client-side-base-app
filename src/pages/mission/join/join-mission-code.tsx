import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Camera, CameraType } from 'react-native-camera-kit';
import {
  Alert,
  AlertDescription,
} from '@/app.Commons/components/controls/alert';
import { Button } from '@/app.Commons/components/controls/button';
import { Input } from '@/app.Commons/components/controls/input';
import { Label } from '@/app.Commons/components/controls/label';
import { SubmitButton } from '@/app.Commons/components/form/submit-button';
import { Text } from '@/app.Commons/components/controls/text';
import { GlobalToast } from '@/client-side.Commons/lib/global-toast';
import { useJoinMissionByKeyMutation } from '@/client-side.Commons/dataLayer/api/company/missionApi';
import TeamUtils from '@/app.Commons/helpers/team-utils';
import { QrCode } from '@/components/ui/icons';
import { PanelPage } from '@/components/ui/panel-page';
import type { ScreenProps } from '@/navigator/pages-config';
import { LocationService } from '@/app.Commons/services/location/location-service';

import { checkSessionAsync } from '@/client-side.Commons/userSession/userSessionApi';
import { UserSessionContext } from '@/client-side.Commons/userSession/userSessionContext';
import { LocationReportEnabledManager } from '@/client-side.Impl/services/location-report-enabler';
import { MissionContextService } from '@/client-side.Commons/services/missions/missionContextService';
import { getErrorDisplayMessage } from '@/client-side.Commons/dataLayer/core/apiError';

type JoinMissionFormValues = {
  joinKey: string;
};

export function JoinMissionCodePage({
  navigation,
  route,
}: ScreenProps<'JoinMissionCodePage'>) {
  const { t } = useTranslation();
  const [joinMissionByKey] = useJoinMissionByKeyMutation();
  const [isPending, setIsPending] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const isSubmittingRef = useRef(false);

  const form = useForm<JoinMissionFormValues>({
    defaultValues: { joinKey: route.params?.joinKey ?? '' },
    mode: 'onChange',
  });

  const doJoinKeyCheck = async (joinKey: string) => {
    const parsedJoinKey = TeamUtils.ParseJoinCode(joinKey);
    if (!TeamUtils.IsValidJoinCode(parsedJoinKey)) {
      const errorMsg = t('Invalid join code format');
      GlobalToast.ShowError(errorMsg);
      form.setError('joinKey', { type: 'manual', message: errorMsg });
      return;
    }
    try {
      await LocationService.GetInstance().StopLocationReport();
      MissionContextService.Stop();
      console.log(`Stopping location report for join key: ${parsedJoinKey}`);
      await joinMissionByKey({ JoinKey: parsedJoinKey }).unwrap();
      console.log(`Attempting to join mission with join key: ${parsedJoinKey}`);
      if (await checkSessionAsync()) {
        console.log(`Session is valid for join key: ${parsedJoinKey}`);
        if (UserSessionContext.HasCompany) {
          console.log(`Company ID is available for join key: ${parsedJoinKey}`);
          LocationReportEnabledManager.GetInstance().RestartLocationAuthAndUpdateReportStatus();
          console.log(`Restarting location report for join key: ${parsedJoinKey}`);
          GlobalToast.ShowSuccess(t('Joined the team'));
          MissionContextService.Start();
          console.log(`Mission context started for join key: ${parsedJoinKey}`);
          navigation.replace('MainMap');
        } else {
          console.warn(`[JoinMissionCodePage]  CompanyId is undefined`);
          navigation.replace('FirstChoicePage');
        }
      }
    } catch (e) {
      // Shown once, on the join key field: the user fixes the key there.
      const errorMsg = getErrorDisplayMessage(e, t('Could not join the mission'));
      form.setError('joinKey', { type: 'manual', message: errorMsg });
    }
  };

  // Runs once for the deep-link case (?joinKey=...); doJoinKeyCheck is intentionally excluded
  // since it closes over form/t and would otherwise re-run this on every render.
  useEffect(() => {
    if (route.params?.joinKey) {
      void doJoinKeyCheck(route.params.joinKey);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleJoin = async () => {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setIsPending(true);
    try {
      const isValid = await form.trigger();
      if (isValid) {
        await doJoinKeyCheck(form.getValues().joinKey);
      }
    } finally {
      isSubmittingRef.current = false;
      setIsPending(false);
    }
  };

  const joinKeyError = form.formState.errors.joinKey?.message;

  // Real back navigation; falls back to FirstChoicePage when there is no history (e.g. deep link).
  const goBack = () => {
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.replace('FirstChoicePage');
  };

  return (
    <PanelPage
      title={t('Join Team')}
      onBack={goBack}
      disabled={isPending}
      contentClassName="gap-2.5 p-4"
      // Keeps the Back / Join Team buttons below the code field above the keyboard too.
      keyboardBottomOffset={110}
    >
      {/*
            <Text className="text-sm text-muted-foreground">
              {t('Enter the join code shared with you, or scan the QR code.')}
            </Text>
            */}

      {isScanning ? (
        <Camera
          style={{ width: '100%', height: 260, borderRadius: 12 }}
          cameraType={CameraType.Back}
          scanBarcode
          onReadCode={async e => {
            setIsScanning(false);
            const code = e.nativeEvent.codeStringValue;
            if (code) {
              form.setValue('joinKey', code);
              await doJoinKeyCheck(code);
            }
          }}
          showFrame
        />
      ) : (
        <Pressable
          onPress={() => setIsScanning(true)}
          disabled={isPending}
          accessibilityRole="button"
          accessibilityLabel={t('Scan QR Code')}
          className="items-center justify-center gap-2 rounded-xl bg-slate-900"
          style={{ height: 260 }}
        >
          <QrCode className="text-white" size={56} />
          <Text className="text-sm text-slate-300">
            {t('Tap to scan the team QR code')}
          </Text>
        </Pressable>
      )}

      <Button
        variant="outline"
        className="mb-3"
        onPress={() => setIsScanning(v => !v)}
        disabled={isPending}
      >
        <View className="flex-row items-center gap-2">
          <QrCode className="text-foreground" size={18} />
          <Text>{isScanning ? t('Stop Scanning') : t('Scan QR Code')}</Text>
        </View>
      </Button>

      <View className="flex-row items-center gap-3">
        <View className="h-px flex-1 bg-border" />
        <Text className="text-xs text-muted-foreground">
          {t('or enter the code')}
        </Text>
        <View className="h-px flex-1 bg-border" />
      </View>

      <View className="mb-6 gap-1.5">
        <Label nativeID="joinKey" className="native:text-sm font-bold">
          {t('Join Code')}
        </Label>
        <Controller
          control={form.control}
          name="joinKey"
          rules={{ required: true }}
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              aria-labelledby="joinKey"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              autoCapitalize="characters"
              autoCorrect={false}
              placeholder={t('e.g. 38FRZVBX')}
              editable={!isPending}
              textAlign="center"
              className="native:h-14 h-14 text-center text-2xl font-bold"
              // letterSpacing adds trailing space after the last char, shifting text/cursor;
              // balance it with equal left padding, and skip it while empty so the caret sits centered.
              style={
                value
                  ? { letterSpacing: 6, paddingLeft: 12 + 6 }
                  : { letterSpacing: 0 }
              }
            />
          )}
        />
      </View>

      {joinKeyError && (
        <Alert variant="destructive">
          <AlertDescription>{joinKeyError}</AlertDescription>
        </Alert>
      )}

      <View className="flex-row gap-3">
        <Button
          variant="secondary"
          className="flex-1"
          onPress={goBack}
          disabled={isPending}
        >
          <Text>{t('Back')}</Text>
        </Button>
        <SubmitButton
          className="flex-1"
          onPress={handleJoin}
          isSubmitting={isPending}
          disabled={isPending}
        >
          <Text>{isPending ? t('Joining...') : t('Join Team')}</Text>
        </SubmitButton>
      </View>
    </PanelPage>
  );
}
