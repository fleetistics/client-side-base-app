import * as React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Text } from '@/app.Commons/components/controls/text';
import { Button } from '@/app.Commons/components/controls/button';
import { PanelPage } from '@/components/ui/panel-page';

import { PhoneField } from '@/app.Commons/components/form/phone-field';
import { MapIconPicker } from '@/app.Commons/components/team/map-icon-picker';
import { GlobalToast } from '@/client-side.Commons/lib/global-toast';
import type { ScreenProps } from '@/navigator/pages-config';
import { ControlField } from '@/app.Commons/components/form/control-field';
import { SubmitButton } from '@/app.Commons/components/form/submit-button';
import { MediaSelector } from '@/app.Commons/components/image/media-selector';
import { GetPatchValue } from '@/app.Commons/components/form/get-patch-value';
import {
  useGetMyUser,
  usePatchUser,
} from '@/client-side.Commons/dataLayer/api/user/myUserApi';
import { useRef } from 'react';
import { BuildFormPatchValue } from '@/client-side.Commons/helpers/form-helper';
import {
  EditUser,
  EditUserGroupKey,
  EditUserHelper,
} from '@/client-side.Commons/dataLayer/model/user/edit-user';
import type { UserPatchDto } from '@/client-side.Commons/dataLayer/open-api';
import { StartMediaUpload } from '@/app.Commons/services/media-uploader/mediaUploadService';
import { ShowApiErrorAlert } from '@/client-side.Commons/lib/show-api-error';

export function EditUserProfile({
  navigation,
}: ScreenProps<'EditUserProfile'>) {
  // Sample usage of the shared i18n setup (see client-side.Commons/i18n): t()'s argument is the
  // English source string itself — the translations backend keys resources by that text,
  // not by a separate id — so it doubles as the untranslated fallback with zero setup.
  const { t } = useTranslation();
  const { data: currentEntity, isLoading } = useGetMyUser();
  const [patchUser] = usePatchUser();
  const isSubmittingRef = useRef(false);

  const {
    control,
    handleSubmit,
    reset,
    formState: { dirtyFields, isSubmitting },
  } = useForm<EditUser>({
    defaultValues: {},
  });

  const fieldsEditable = !isLoading && !isSubmitting;

  React.useEffect(() => {
    if (currentEntity) {
      // Copy: the query result is frozen by RTK, so it can't be mutated in place.
      const userToEdit = { ...currentEntity } as EditUser;
      EditUserHelper.PrepareMediasToEdit(userToEdit);
      reset(userToEdit);
    }
  }, [currentEntity, reset]);

  const onSubmit = handleSubmit(async values => {
    if (!currentEntity || isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    try {
      console.log(
        `EditUserProfile::onSubmit values, dirtyFields`,
        values,
        dirtyFields,
      );
      const patch = BuildFormPatchValue<UserPatchDto>(values, dirtyFields);
      console.log(`EditUserProfile::onSubmit patch`, patch);
      if (patch && currentEntity.Id !== undefined) {
        await patchUser({ userId: currentEntity.Id, patch }).unwrap();
        console.log(`EditUserProfile::onSubmit success`);
        reset(values);
        StartMediaUpload(patch);
        GlobalToast.ShowSuccess(t('Profile updated'));
      }
    } catch (e) {
      console.warn(`EditUserProfile::onSubmit failed`, e);
      ShowApiErrorAlert(
        e,
        t('Could not save the profile'),
        t('Please try again.'),
      );
    } finally {
      isSubmittingRef.current = false;
    }
  });

  const lbl = 'native:text-sm font-bold';
  return (
    <PanelPage
      title={t('Edit Profile')}
      onBack={() => navigation.goBack()}
      disabled={isSubmitting}
      contentClassName="gap-2.5 p-4"
    >
      {isLoading && (
        <View className="flex-row items-center gap-2">
          <ActivityIndicator size="small" />
          <Text className="text-sm text-muted-foreground">{t('Loading')}</Text>
        </View>
      )}
      <ControlField
        control={control}
        name="DisplayName"
        label={t('Display Name')}
        labelClassName={lbl}
        editable={fieldsEditable}
      />
      <ControlField
        control={control}
        name="FirstName"
        label={t('First Name')}
        labelClassName={lbl}
        editable={fieldsEditable}
      />
      <ControlField
        control={control}
        name="LastName"
        label={t('Last Name')}
        labelClassName={lbl}
        editable={fieldsEditable}
      />
      <PhoneField
        control={control}
        name="Phone"
        label={t('Phone Number')}
        labelClassName={lbl}
        editable={fieldsEditable}
      />
      <ControlField
        control={control}
        name="Email"
        label={t('Email')}
        labelClassName={lbl}
        editable={fieldsEditable}
      />
      <MediaSelector
        control={control}
        name="Medias"
        label={t('Profile Photo')}
        labelClassName={lbl}
        singleMode
        variant="avatar"
        hideVideo
        readOnly={!fieldsEditable}
        groupKey={EditUserGroupKey.Avatar}
      />
      <MediaSelector
        control={control}
        name="Medias"
        label={t('Government ID')}
        labelClassName={lbl}
        singleMode
        hideVideo
        readOnly={!fieldsEditable}
        groupKey={EditUserGroupKey.GovID}
      />
      <MapIconPicker
        control={control}
        name="IconKeyOnMap"
        label={t('Map Icon')}
        labelClassName={lbl}
        editable={fieldsEditable}
      />
      <View className="flex-row gap-3">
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
          disabled={isLoading}
        >
          <Text>{t('Save')}</Text>
        </SubmitButton>
      </View>
    </PanelPage>
  );
}
