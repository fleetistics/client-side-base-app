import type { UserPatchDto } from '@/client-side.Commons/dataLayer/open-api';
import { ScreenProps } from '@/navigator/pages-config';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Button } from '@/app.Commons/components/controls/button';
import { PanelPage } from '@/components/ui/panel-page';

import { Text } from '@/app.Commons/components/controls/text';
import { ControlField } from '@/app.Commons/components/form/control-field';
import { PhoneField } from '@/app.Commons/components/form/phone-field';
import { SubmitButton } from '@/app.Commons/components/form/submit-button';
import { MediaSelector } from '@/app.Commons/components/image/media-selector';
import { MapIconPicker } from '@/app.Commons/components/team/map-icon-picker';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import {
  useGetMyUser,
  usePatchUser,
} from '@/client-side.Commons/dataLayer/api/user/myUserApi';
import {
  EditUser,
  EditUserGroupKey,
  EditUserHelper,
} from '@/client-side.Commons/dataLayer/model/user/edit-user';
import { BuildFormPatchValue } from '@/client-side.Commons/helpers/form-helper';
import { StartMediaUpload } from '@/app.Commons/services/media-uploader/mediaUploadService';
import { GlobalToast } from '@/client-side.Commons/lib/global-toast';
import { ShowApiErrorAlert } from '@/client-side.Commons/lib/show-api-error';

export function JoinMissionYourInfoPage({
  navigation,
}: ScreenProps<'JoinMissionYourInfoPage'>) {
  const { t } = useTranslation();
  const myUser = useGetMyUser();
  const [patchUser] = usePatchUser();

  const isSubmittingRef = useRef(false);
  const loadErrorShownRef = useRef(false);

  const {
    control,
    handleSubmit,
    reset,
    formState: { dirtyFields, isSubmitting },
  } = useForm<EditUser>({});

  const isLoaded = myUser.isSuccess;
  const loadError = myUser.error;
  const isLoading = !isLoaded && !loadError;

  const fieldsEditable = isLoaded && !isSubmitting;

  // A failed load leaves nothing to edit: tell the user, and send them back to the initial page
  // once they close the alert.
  useEffect(() => {
    if (!loadError || loadErrorShownRef.current) return;
    loadErrorShownRef.current = true;
    ShowApiErrorAlert(
      loadError,
      t('Could not load your information'),
      t('Please try again.'),
      undefined,
      () => navigation.replace('FirstChoicePage'),
    );
  }, [loadError, navigation, t]);

  useEffect(() => {
    if (!isLoaded) return;
    // Copy: the query result is frozen by RTK, so it can't be mutated in place.
    const user = { ...myUser.data } as EditUser;
    EditUserHelper.PrepareMediasToEdit(user);
    reset(user);
  }, [isLoaded, myUser.data, reset]);

  const onSubmit = handleSubmit(async values => {
    if (isSubmittingRef.current || myUser.data?.Id === undefined) return;
    isSubmittingRef.current = true;
    try {
      const patch = BuildFormPatchValue<UserPatchDto>(values, dirtyFields);
      console.log(`JoinMissionYourInfoPage::onSubmit patch`, patch);
      if (patch) {
        await patchUser({ userId: myUser.data.Id, patch }).unwrap();
        GlobalToast.ShowSuccess(t('Information updated'));
        reset(values);
        StartMediaUpload(patch);
      }
      navigation.navigate('JoinMissionCodePage');
    } catch (e) {
      console.warn(`JoinMissionYourInfoPage::onSubmit failed`, e);
      ShowApiErrorAlert(
        e,
        t('Could not update your information'),
        t('Please try again.'),
      );
    } finally {
      isSubmittingRef.current = false;
    }
  });

  return (
    <PanelPage
      title={t('Your Information')}
      onBack={() => navigation.replace('FirstChoicePage')}
      disabled={isSubmitting}
      contentClassName="gap-4 p-4"
    >
      {isLoading && (
        <View className="flex-row items-center gap-2">
          <ActivityIndicator size="small" />
          <Text className="text-sm text-muted-foreground">{t('Loading')}</Text>
        </View>
      )}

      <ControlField
        control={control}
        name="FirstName"
        label={t('First Name')}
        editable={fieldsEditable}
        rules={{
          validate: v =>
            !!String(v ?? '').trim() || t('First name is required'),
        }}
      />
      <ControlField
        control={control}
        name="LastName"
        label={t('Last Name')}
        editable={fieldsEditable}
      />
      <PhoneField
        control={control}
        name="Phone"
        label={t('Phone Number')}
        editable={fieldsEditable}
      />
      <MediaSelector
        control={control}
        name="Medias"
        label={t('Profile Photo')}
        groupKey={EditUserGroupKey.Avatar}
        singleMode
        hideVideo
        readOnly={!fieldsEditable}
      />
      <MapIconPicker
        control={control}
        name="IconKeyOnMap"
        label={t('Map Icon')}
        editable={fieldsEditable}
      />

      <View className="flex-row gap-3">
        <Button
          variant="secondary"
          className="flex-1"
          onPress={() => navigation.replace('FirstChoicePage')}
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
          <Text>{t('Save')}</Text>
        </SubmitButton>
      </View>
    </PanelPage>
  );
}
