import { useEffect, useRef } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { PanelPage } from '@/components/ui/panel-page';
import {
  CarFront,
  FileText,
  Flag,
  Hash,
  House,
  Mail,
  MapPin,
  ShieldCheck,
  Star,
  TriangleAlert,
  User,
} from '@/components/ui/icons';
import { CollapsibleSection } from '@/components/ui/collapsible-section';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/app.Commons/components/controls/button';
import { Text } from '@/app.Commons/components/controls/text';
import { ControlField } from '@/app.Commons/components/form/control-field';
import { SubmitButton } from '@/app.Commons/components/form/submit-button';
import { MediaSelector } from '@/app.Commons/components/image/media-selector';
import { DateTimeField } from '@/app.Commons/components/form/date-time-field';
import { SelectField } from '@/app.Commons/components/form/select-field';
import {
  useGetCreatingMissionQuery,
  useLazyGetActiveMissionQuery,
  usePatchCreatingMissionMutation,
  useStartMissionMutation,
} from '@/client-side.Commons/dataLayer/api/company/missionApi';
import { EditMissionDetailsHelper } from '@/client-side.Commons/dataLayer/model/mission/edit-mission-details';
import { MissionMediaGroupKey } from '@/client-side.Commons/dataLayer/model/mission/mission-const';

import type {
  MissionCreatePatchDto,
  MissionDetailsPatchDto,
} from '@/client-side.Commons/dataLayer/open-api';
import type { EditCreatingMission } from '@/pages/mission/create/create-mission';
import { StartMediaUpload } from '@/app.Commons/services/media-uploader/mediaUploadService';
import { checkSessionAsync } from '@/client-side.Commons/userSession/userSessionApi';
import { BuildFormPatchValue } from '@/client-side.Commons/helpers/form-helper';
import { GlobalAlert } from '@/client-side.Commons/lib/global-alert';
import { GlobalToast } from '@/client-side.Commons/lib/global-toast';
import type { ScreenProps } from '@/navigator/pages-config';
import { LocationReportEnabledManager } from '@/client-side.Impl/services/location-report-enabler';
import { LocationService } from '@/app.Commons/services/location/location-service';
import { UserSessionContext } from '@/client-side.Commons/userSession/userSessionContext';
import { MissionContextService } from '@/client-side.Commons/services/missions/missionContextService';
import { ShowApiErrorAlert } from '@/client-side.Commons/lib/show-api-error';

const LABEL = 'native:text-sm font-bold';
const SEX_OPTIONS = ['Male', 'Female', 'Other', 'Unknown'] as const;
const RACE_OPTIONS = [
  'White',
  'Black',
  'Hispanic',
  'Asian',
  'Other',
  'Unknown',
] as const;

export function MissionDetailsPage({
  navigation,
}: ScreenProps<'MissionDetailsPage'>) {
  const { t } = useTranslation();
  const creatingMission = useGetCreatingMissionQuery();
  const [patchCreatingMission] = usePatchCreatingMissionMutation();
  const [startMissionMutation] = useStartMissionMutation();
  const [fetchActiveMission] = useLazyGetActiveMissionQuery();

  const isSubmittingRef = useRef(false);
  const formInitializedRef = useRef(false);
  const loadErrorShownRef = useRef(false);

  const {
    control,
    handleSubmit,
    reset,
    formState: { dirtyFields, isSubmitting },
  } = useForm<EditCreatingMission>({});

  // creatingMission.data is null (not an error) when the user has no mission in progress.
  const isLoaded = creatingMission.isSuccess;
  const hasLoadError = creatingMission.isError;
  const isLoading = !isLoaded && !hasLoadError;
  const missionId = creatingMission.data?.Mission?.Id;

  const fieldsEditable = isLoaded && !!missionId && !isSubmitting;

  // A failed load leaves nothing to edit: tell the user, and send them back to the initial page
  // once they close the alert.
  useEffect(() => {
    if (!hasLoadError || loadErrorShownRef.current) return;
    loadErrorShownRef.current = true;
    ShowApiErrorAlert(
      creatingMission.error,
      t('Could not load the mission data'),
      t('Please try again.'),
      undefined,
      () => navigation.replace('FirstChoicePage'),
    );
  }, [hasLoadError, creatingMission.error, navigation, t]);

  // Runs once, when creatingMission has loaded successfully. Not re-run on later cache refreshes
  // (patch/start upsert creatingMission), which would wipe what the user typed - or, after start,
  // find no mission at all.
  useEffect(() => {
    if (!isLoaded || formInitializedRef.current) return;
    formInitializedRef.current = true;
    if (!missionId) {
      GlobalAlert.ShowError(
        t('Create the mission before adding its details'),
        t('No mission in progress'),
        undefined,
        () => navigation.navigate('CreateMissionPage'),
      );
      return;
    }
    reset({
      ...creatingMission.data,
      MissionDetails: EditMissionDetailsHelper.PrepareToEdit(
        creatingMission.data?.MissionDetails,
      ),
    } as EditCreatingMission);
  }, [isLoaded, missionId, creatingMission.data, navigation, reset, t]);

  const startMission = async (missionId: number) => {
    try {
      await LocationService.GetInstance().StopLocationReport();
      await startMissionMutation(missionId).unwrap();
      if (await checkSessionAsync()) {
        if (UserSessionContext.HasCompany) {
          // Force-refresh the cached active mission so useGetActiveMissionQuery subscribers see the started mission.
          await fetchActiveMission(undefined, false);
          LocationReportEnabledManager.GetInstance().RestartLocationAuthAndUpdateReportStatus();
          GlobalToast.ShowSuccess(t('Team started'));
          MissionContextService.Start();
          navigation.replace('MainMap');
        } else {
          console.warn('[MissionDetailsPage] CompanyId is undefined');
          navigation.replace('FirstChoicePage');
        }
      }
    } catch (error) {
      console.error('[MissionDetailsPage] startMission failed', error);
      ShowApiErrorAlert(
        error,
        t('Could not start the team'),
        t('Please try again.'),
      );
      navigation.replace('FirstChoicePage');
    }
  };
  const canSkip = isLoaded && !!missionId && !isSubmitting;
  const onSkip = async () => {
    if (!missionId || isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    try {
      await startMission(missionId);
    } finally {
      isSubmittingRef.current = false;
    }
  };
  const onSubmit = handleSubmit(async values => {
    if (!missionId || isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    try {
      console.log(`MissionDetailsPage::onSubmit values`, values);
      const missionDetails = BuildFormPatchValue<MissionDetailsPatchDto>(
        values.MissionDetails,
        dirtyFields.MissionDetails,
      );
      console.log(`MissionDetailsPage::onSubmit patch`, missionDetails);
      if (missionDetails) {
        const patch: MissionCreatePatchDto = { MissionDetails: missionDetails };
        await patchCreatingMission({ missionId, patch }).unwrap();
        reset(values);
        StartMediaUpload(missionDetails);
      }
      await startMission(missionId);
    } catch (e) {
      console.warn(`MissionDetailsPage::onSubmit failed`, e);
      // unwrap() rejects with the RTK error, whose body carries the server's description of what
      // went wrong (validation message, ProblemDetails detail...) - show that, not a generic text.
      ShowApiErrorAlert(
        e,
        t('Could not start the team'),
        t('Please try again.'),
      );
    } finally {
      isSubmittingRef.current = false;
    }
  });

  return (
    <PanelPage
      title={t('Team Brief')}
      onBack={() => navigation.replace('FirstChoicePage')}
      disabled={isSubmitting}
      contentClassName="gap-2 p-4"
    >
      {isLoading && (
        <View className="flex-row items-center gap-2">
          <ActivityIndicator size="small" />
          <Text className="text-sm text-muted-foreground">{t('Loading')}</Text>
        </View>
      )}

      <CollapsibleSection
        icon={User}
        title={t('Subject')}
        /* subtitle={t('{{count}} fields', { count: N })} */ defaultOpen
      >
        <View className="flex-row gap-2.5">
          <View className="flex-[1.6]">
            <ControlField
              control={control}
              name="MissionDetails.SubjectName"
              label={t('Name')}
              labelClassName={LABEL}
              editable={fieldsEditable}
            />
          </View>
          <View className="flex-1">
            <ControlField
              control={control}
              name="MissionDetails.Age"
              label={t('Age')}
              labelClassName={LABEL}
              editable={fieldsEditable}
            />
          </View>
        </View>
        <View className="flex-row gap-2.5">
          <View className="flex-1">
            <SelectField
              control={control}
              name="MissionDetails.Sex"
              label={t('Sex')}
              labelClassName={LABEL}
              options={SEX_OPTIONS}
              editable={fieldsEditable}
            />
          </View>
          <View className="flex-1">
            <SelectField
              control={control}
              name="MissionDetails.Race"
              label={t('Race')}
              labelClassName={LABEL}
              options={RACE_OPTIONS}
              editable={fieldsEditable}
            />
          </View>
        </View>
        <ControlField
          control={control}
          name="MissionDetails.Description"
          label={t('Description')}
          labelClassName={LABEL}
          icon={FileText}
          editable={fieldsEditable}
          multiline
        />
      </CollapsibleSection>

      <CollapsibleSection
        icon={MapPin}
        title={t(
          'Last seen',
        )} /* subtitle={t('{{count}} fields', { count: N })} */
      >
        <ControlField
          control={control}
          name="MissionDetails.LastLocation"
          label={t('Last Location')}
          labelClassName={LABEL}
          editable={fieldsEditable}
        />
        <DateTimeField
          control={control}
          name="MissionDetails.LastSeenDate"
          label={t('Last Date Seen')}
          labelClassName={LABEL}
          editable={fieldsEditable}
          timePicker
          use24Hour
        />
      </CollapsibleSection>

      <CollapsibleSection
        icon={CarFront}
        title={t(
          'Vehicle',
        )} /* subtitle={t('{{count}} fields', { count: N })} */
      >
        <ControlField
          control={control}
          name="MissionDetails.VehicleDescription"
          label={t('Vehicle Description')}
          labelClassName={LABEL}
          icon={CarFront}
          editable={fieldsEditable}
        />
        <ControlField
          control={control}
          name="MissionDetails.LicensePlate"
          label={t('License Plate')}
          labelClassName={LABEL}
          icon={Hash}
          editable={fieldsEditable}
        />
      </CollapsibleSection>

      <CollapsibleSection
        icon={TriangleAlert}
        title={t(
          'Threat and notes',
        )} /* subtitle={t('{{count}} fields', { count: N })} */
      >
        <ControlField
          control={control}
          name="MissionDetails.Weapons"
          label={t('Weapons')}
          labelClassName={LABEL}
          editable={fieldsEditable}
        />
        <ControlField
          control={control}
          name="MissionDetails.UniqueFeatures"
          label={t('Unique Features')}
          labelClassName={LABEL}
          editable={fieldsEditable}
          multiline
        />
        <ControlField
          control={control}
          name="MissionDetails.SpecialInstructions"
          label={t('Special Instructions')}
          labelClassName={LABEL}
          editable={fieldsEditable}
          multiline
        />
      </CollapsibleSection>

      <CollapsibleSection
        icon={Flag}
        title={t(
          'Raid Details',
        )} /* subtitle={t('{{count}} fields', { count: N })} */
      >
        <ControlField
          control={control}
          name="MissionDetails.RallyPoint"
          label={t('Rally Point & Time')}
          labelClassName={LABEL}
          editable={fieldsEditable}
        />
        <ControlField
          control={control}
          name="MissionDetails.RaidAddress"
          label={t('Raid Address & Time')}
          labelClassName={LABEL}
          editable={fieldsEditable}
        />
        <ControlField
          control={control}
          name="MissionDetails.Notes"
          label={t('Notes')}
          labelClassName={LABEL}
          editable={fieldsEditable}
          multiline
        />
        <MediaSelector
          control={control}
          name="MissionDetails.Medias"
          label={t('Suspect Photo')}
          labelClassName={LABEL}
          groupKey={MissionMediaGroupKey.SuspectPhoto}
          singleMode
          variant="avatar"
          hideVideo
          readOnly={!fieldsEditable}
        />
      </CollapsibleSection>

      <CollapsibleSection
        icon={ShieldCheck}
        title={t(
          'Team Lead',
        )} /* subtitle={t('{{count}} fields', { count: N })} */
      >
        <ControlField
          control={control}
          name="MissionDetails.TeamLeadName"
          label={t('Team Lead Name')}
          labelClassName={LABEL}
          icon={User}
          editable={fieldsEditable}
        />
        <ControlField
          control={control}
          name="MissionDetails.TeamLeadPhone"
          label={t('Phone')}
          labelClassName={LABEL}
          editable={fieldsEditable}
        />
        <ControlField
          control={control}
          name="MissionDetails.TeamLeadEmail"
          label={t('Email')}
          labelClassName={LABEL}
          icon={Mail}
          editable={fieldsEditable}
        />
        <ControlField
          control={control}
          name="MissionDetails.TeamLeadNotes"
          label={t('Notes')}
          labelClassName={LABEL}
          editable={fieldsEditable}
          multiline
        />
      </CollapsibleSection>
      <View className="mt-auto flex-row gap-3 pt-2">
        <Button
          variant="secondary"
          className="flex-1"
          onPress={() => navigation.goBack()}
          disabled={isSubmitting}
        >
          <Text>{t('Back')}</Text>
        </Button>
        <Button
          variant="secondary"
          className="flex-1"
          onPress={onSkip}
          disabled={!canSkip}
        >
          <Text>{t('Skip')}</Text>
        </Button>
        <SubmitButton
          className="flex-1"
          onPress={() => onSubmit()}
          isSubmitting={isSubmitting}
          disabled={!fieldsEditable}
        >
          <Text>{t('Start Team')}</Text>
        </SubmitButton>
      </View>
    </PanelPage>
  );
}
