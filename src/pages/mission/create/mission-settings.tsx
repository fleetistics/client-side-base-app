import { useEffect, useRef } from 'react';
import { ActivityIndicator, Image, Pressable, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/app.Commons/components/controls/button';
import { Checkbox } from '@/app.Commons/components/controls/checkbox';
import { Text } from '@/app.Commons/components/controls/text';
import { SubmitButton } from '@/app.Commons/components/form/submit-button';
import { PanelPage } from '@/components/ui/panel-page';
import { Copy } from '@/components/ui/icons';
import {
  ValueSelectField,
  type SelectOption,
} from '@/components/ui/value-select-field';
import {
  useGetCreatingMissionQuery,
  usePatchCreatingMissionMutation,
} from '@/client-side.Commons/dataLayer/api/company/missionApi';
import { EditMissionDetailsHelper } from '@/client-side.Commons/dataLayer/model/mission/edit-mission-details';
import type { MissionCreatePatchDto } from '@/client-side.Commons/dataLayer/open-api';
import type { EditCreatingMission } from '@/pages/mission/create/create-mission';
import { copyToClipboard } from '@/pages/map/copy-to-clipboard';
import type { ScreenProps } from '@/navigator/pages-config';
import { ShowApiErrorAlert } from '@/client-side.Commons/lib/show-api-error';

/** ExpirationPeriodHours value meaning the team never expires. */
export const INDEFINITE_PERIOD_ID = -1;
const DEFAULT_EXPIRATION_HOURS = 8;

const EXPIRATION_OPTIONS: readonly SelectOption[] = [
  ...[8, 16, 24, 32, 40, 48, 56, 64, 72].map(hours => ({
    value: hours,
    label: `${hours} Hours`,
  })),
  { value: INDEFINITE_PERIOD_ID, label: 'Indefinite' },
];

export function MissionSettingsPage({
  navigation,
}: ScreenProps<'MissionSettingsPage'>) {
  const { t } = useTranslation();
  const creatingMissionQuery = useGetCreatingMissionQuery();
  const [patchCreatingMission] = usePatchCreatingMissionMutation();

  const isSubmittingRef = useRef(false);
  const formInitializedRef = useRef(false);
  const loadErrorShownRef = useRef(false);

  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm<EditCreatingMission>({});

  // creatingMission.data is null (not an error) when the user has no mission in progress.
  const hasLoadError = creatingMissionQuery.isError;
  const isLoading = !creatingMissionQuery.isSuccess && !hasLoadError;
  const missionId = creatingMissionQuery.data?.Mission?.Id;
  const joinKey = creatingMissionQuery.data?.Mission?.JoinKey;
  const joinQrCode = creatingMissionQuery.data?.Mission?.JoinQrCode;

  const fieldsEditable =
    creatingMissionQuery.isSuccess && !!missionId && !isSubmitting;

  useEffect(() => {
    if (!hasLoadError || loadErrorShownRef.current) return;
    loadErrorShownRef.current = true;
    ShowApiErrorAlert(
      creatingMissionQuery.error,
      t('Could not load the mission data'),
      t('Please try again.'),
      undefined,
      () => navigation.replace('FirstChoicePage'),
    );
  }, [hasLoadError, creatingMissionQuery.error, navigation, t]);

  useEffect(() => {
    if (creatingMissionQuery.isSuccess && creatingMissionQuery.data) return;
    reset(creatingMissionQuery.data as EditCreatingMission);
  }, [creatingMissionQuery.isSuccess, creatingMissionQuery.data, reset]);

  const onSubmit = handleSubmit(async values => {
    if (!missionId || isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    try {
      // Always sent: the select shows the default when the mission has no period yet, so what the user sees is what is saved.
      const patch: MissionCreatePatchDto = {
        Mission: {
          ExpirationPeriodHours:
            values.Mission?.ExpirationPeriodHours ?? DEFAULT_EXPIRATION_HOURS,
        },
        MissionDetails: {
          RequirePhotoId: !!values.MissionDetails?.RequirePhotoId,
        },
      };
      await patchCreatingMission({ missionId, patch }).unwrap();
      navigation.navigate('MissionDetailsPage');
    } catch (e) {
      console.warn(`MissionSettingsPage::onSubmit failed`, e);
      ShowApiErrorAlert(
        e,
        t('Could not save the team settings'),
        t('Please try again.'),
      );
    } finally {
      isSubmittingRef.current = false;
    }
  });

  const copyCode = () => {
    if (!joinKey) return;
    copyToClipboard(joinKey, 'Code');
  };

  return (
    <PanelPage
      title={t('Team Settings')}
      onBack={() => navigation.replace('FirstChoicePage')}
      disabled={isSubmitting}
      contentClassName="gap-4 p-4"
      footer={
        <View className="flex-row gap-3 px-4 pb-4 pt-2">
          <Button
            variant="secondary"
            className="flex-1"
            onPress={() => navigation.goBack()}
            disabled={isSubmitting}
          >
            <Text>{t('Back')}</Text>
          </Button>
          <SubmitButton
            className="flex-1"
            onPress={() => onSubmit()}
            isSubmitting={isSubmitting}
            disabled={!fieldsEditable}
          >
            <Text>{t('Next')}</Text>
          </SubmitButton>
        </View>
      }
    >
      {isLoading && (
        <View className="flex-row items-center gap-2">
          <ActivityIndicator size="small" />
          <Text className="text-sm text-muted-foreground">{t('Loading')}</Text>
        </View>
      )}

      <View className="gap-1.5">
        <Text className="text-sm font-bold">{t('Your Team Code')}</Text>
        <View className="flex-row items-center gap-2">
          <View className="native:h-12 h-12 flex-1 items-center justify-center rounded-md border border-input bg-muted">
            <Text className="text-lg font-bold tracking-widest">
              {joinKey ?? ''}
            </Text>
          </View>
          <Pressable
            onPress={copyCode}
            disabled={!joinKey}
            className="h-12 w-12 items-center justify-center rounded-md bg-muted"
            accessibilityLabel={t('Copy')}
          >
            <Copy className="text-foreground" size={18} />
          </Pressable>
        </View>
        <Text className="text-xs text-muted-foreground">
          {t('Share this code with your pursuit team')}
        </Text>
      </View>

      <View className="my-4 items-center gap-2 rounded-lg border border-input p-4">
        <Text className="text-sm font-bold">{t('Scan to Join')}</Text>
        {joinQrCode ? (
          <Image
            source={{ uri: joinQrCode }}
            style={{ width: 160, height: 160 }}
            resizeMode="contain"
          />
        ) : (
          <View style={{ width: 160, height: 160 }} />
        )}
      </View>

      <ValueSelectField
        control={control}
        name="Mission.ExpirationPeriodHours"
        label={t('Team Expiration')}
        labelClassName="native:text-sm font-bold"
        options={EXPIRATION_OPTIONS.map(o => ({ ...o, label: t(o.label) }))}
        defaultValue={DEFAULT_EXPIRATION_HOURS}
        editable={fieldsEditable}
      />

      {/* <Controller
        control={control}
        name="MissionDetails.RequirePhotoId"
        render={({ field }) => (
          <Pressable
            disabled={!fieldsEditable}
            onPress={() => field.onChange(!field.value)}
            className={`flex-row items-center gap-3 ${fieldsEditable ? '' : 'opacity-50'}`}
          >
            <Checkbox
              checked={!!field.value}
              onCheckedChange={field.onChange}
              disabled={!fieldsEditable}
            />
            <Text className="flex-1 text-sm">
              {t('Require members to upload photo ID.')}
            </Text>
          </Pressable>
        )}
      /> */}
    </PanelPage>
  );
}
