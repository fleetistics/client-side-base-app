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
import { PhoneField } from '@/app.Commons/components/form/phone-field';
import {
  useGetActiveMissionQuery,
  usePatchActiveMissionMutation,
} from '@/client-side.Commons/dataLayer/api/company/missionApi';
import { EditMissionDetailsHelper } from '@/client-side.Commons/dataLayer/model/mission/edit-mission-details';
import { MissionMediaGroupKey } from '@/client-side.Commons/dataLayer/model/mission/mission-const';

import type {
  MissionCreatePatchDto,
  MissionDetailsPatchDto,
} from '@/client-side.Commons/dataLayer/open-api';
import type { EditCreatingMission } from '@/pages/mission/create/create-mission';
import { StartMediaUpload } from '@/app.Commons/services/media-uploader/mediaUploadService';
import { BuildFormPatchValue } from '@/client-side.Commons/helpers/form-helper';
import { GlobalAlert } from '@/client-side.Commons/lib/global-alert';
import type { ScreenProps } from '@/navigator/pages-config';
import { GlobalToast } from '@/client-side.Commons/lib/global-toast';
import { UserSessionContext } from '@/client-side.Commons/userSession/userSessionContext';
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

/** Edit the active mission's brief. Only the mission creator may use it. */
export function EditMissionDetailsPage({
  navigation,
}: ScreenProps<'EditMissionDetailsPage'>) {
  const { t } = useTranslation();
  const activeMission = useGetActiveMissionQuery();
  const [patchActiveMission] = usePatchActiveMissionMutation();

  const isSubmittingRef = useRef(false);
  const formInitializedRef = useRef(false);
  const guardShownRef = useRef(false);

  const {
    control,
    handleSubmit,
    reset,
    formState: { dirtyFields, isSubmitting },
  } = useForm<EditCreatingMission>({});

  const isLoaded = activeMission.isSuccess;
  const hasLoadError = activeMission.isError;
  const isLoading = !isLoaded && !hasLoadError;
  const missionId = activeMission.data?.Mission?.Id;
  const creatorId = activeMission.data?.Mission?.CreatorUserId;
  const isCreator =
    creatorId != null && creatorId === UserSessionContext.UserId;
  const fieldsEditable = isLoaded && !!missionId && isCreator && !isSubmitting;

  useEffect(() => {
    if (!hasLoadError || guardShownRef.current) return;
    guardShownRef.current = true;
    ShowApiErrorAlert(
      activeMission.error,
      t('Could not load the mission data'),
      t('Please try again.'),
      undefined,
      () => navigation.goBack(),
    );
  }, [hasLoadError, activeMission.error, navigation, t]);

  // Runs once, on the first successful load - later cache refreshes (after save) must not wipe what the user typed.
  useEffect(() => {
    if (!isLoaded || formInitializedRef.current) return;
    formInitializedRef.current = true;
    if (!missionId || !isCreator) {
      guardShownRef.current = true;
      GlobalAlert.ShowError(
        t(
          missionId
            ? 'Only the creator of the mission can edit it'
            : 'There is no active mission',
        ),
        t('Cannot edit the mission'),
        undefined,
        () => navigation.goBack(),
      );
      return;
    }
    reset({
      ...activeMission.data,
      MissionDetails: EditMissionDetailsHelper.PrepareToEdit(
        activeMission.data?.MissionDetails,
      ),
    } as EditCreatingMission);
  }, [
    isLoaded,
    missionId,
    isCreator,
    activeMission.data,
    navigation,
    reset,
    t,
  ]);

  const onSubmit = handleSubmit(async values => {
    if (!missionId || isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    try {
      const missionDetails = BuildFormPatchValue<MissionDetailsPatchDto>(
        values.MissionDetails,
        dirtyFields.MissionDetails,
      );
      if (missionDetails) {
        const patch: MissionCreatePatchDto = { MissionDetails: missionDetails };
        await patchActiveMission({ missionId, patch }).unwrap();
        reset(values);
        StartMediaUpload(missionDetails);
        GlobalToast.ShowSuccess(t('Team brief updated'));
      }
      navigation.goBack();
    } catch (e) {
      console.warn(`EditMissionDetailsPage::onSubmit failed`, e);
      ShowApiErrorAlert(
        e,
        t('Could not save the team brief'),
        t('Please try again.'),
      );
    } finally {
      isSubmittingRef.current = false;
    }
  });

  return (
    <PanelPage
      title={t('Edit Team Brief')}
      onBack={() => navigation.goBack()}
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
        <PhoneField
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
          <Text>{t('Cancel')}</Text>
        </Button>
        <SubmitButton
          className="flex-1"
          onPress={() => onSubmit()}
          isSubmitting={isSubmitting}
          disabled={!fieldsEditable}
        >
          <Text>{t('Save')}</Text>
        </SubmitButton>
      </View>
    </PanelPage>
  );
}
