import { useContext, useRef, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, ScrollView, View } from 'react-native';
import { useKeyboardScrollPadding } from '@/app.Commons/helpers/use-keyboard-scroll-padding';
import { NavigationContext, NavigationRouteContext, type RouteProp } from '@react-navigation/native';
import { Alert as StatusAlert, AlertDescription } from '@/app.Commons/components/controls/alert';
import { Label } from '@/app.Commons/components/controls/label';
import { Input } from '@/app.Commons/components/controls/input';
import { SubmitButton } from '@/app.Commons/components/form/submit-button';
import { Text } from '@/app.Commons/components/controls/text';
import { PanelPage } from '@/components/ui/panel-page';
import { submitIssueReport } from '@/app.Commons/services/logging/logUploadService';
import { GlobalToast } from '@/client-side.Commons/lib/global-toast';
import { APP_CONFIG } from '@/client-side.Impl/config/app-config';
import type { NavigatorPages } from '@/navigator/pages-config';

export function ReportIssuePage() {
  const keyboardPadding = useKeyboardScrollPadding();
  // Read through the contexts, not useRoute/useNavigation: AppErrorBoundary renders this page outside
  // the NavigationContainer, where those hooks throw.
  const navigation = useContext(NavigationContext);
  const route = useContext(NavigationRouteContext) as RouteProp<NavigatorPages, 'ReportIssuePage'> | undefined;
  const issueContext = route?.params?.issueContext;
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<'success' | 'error' | undefined>(undefined);
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);

  const onReport = async () => {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setStatus(undefined);
    setErrorMessage(undefined);
    try {
      const logId = await submitIssueReport(description, issueContext);
      GlobalToast.ShowSuccess('Logs were successfully sent');
      const subject = `Report a problem from ${APP_CONFIG.APP_NAME}`;
      const text = `${description.trim()}

Report Log Id: ${logId ?? 'unknown'}`;
      const mailUrl = `mailto:${APP_CONFIG.SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
      setDescription('');
      if (navigation?.canGoBack()) navigation.goBack();
      else setStatus('success');
      Linking.openURL(mailUrl).catch((err) => console.warn('ReportIssuePage::mailto failed', err));
    } catch (err) {
      console.error('ReportIssuePage::onReport failed', err);
      setStatus('error');
      setErrorMessage(err instanceof Error ? err.message : String(err));
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const body = (
    <>
      <Text className="text-sm text-muted-foreground">
        Your description is sent to support together with this device's app logs.
      </Text>

      {issueContext ? (
        <View className="gap-1.5">
          <Label nativeID="issueContextLabel">Details</Label>
          <View
            aria-labelledby="issueContextLabel"
            className="rounded-md border border-input bg-muted px-3 py-2"
          >
            <Text className="text-sm text-muted-foreground">{issueContext}</Text>
          </View>
        </View>
      ) : null}

      <View className="gap-1.5">
        <Label nativeID="issueDescription">Describe the issue</Label>
        <Input
          aria-labelledby="issueDescription"
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={6}
          textAlignVertical="top"
          className="h-40 native:h-40 py-2 native:py-2"
          editable={!isSubmitting}
        />
      </View>

      {status === 'success' && (
        <StatusAlert>
          <AlertDescription>Thanks — your report and logs were sent.</AlertDescription>
        </StatusAlert>
      )}
      {status === 'error' && (
        <StatusAlert variant="destructive">
          <AlertDescription>Failed to send report{errorMessage ? `: ${errorMessage}` : ''}</AlertDescription>
        </StatusAlert>
      )}

      <SubmitButton onPress={onReport} isSubmitting={isSubmitting} disabled={isSubmitting || !description.trim()}>
        <Text>Send</Text>
      </SubmitButton>
    </>
  );

  // Opened from a screen (Settings, an error alert): the stack has no header, so give it a close button.
  if (navigation?.canGoBack()) {
    return (
      <PanelPage title="Report a Problem" onBack={() => navigation.goBack()} disabled={isSubmitting}>
        {body}
      </PanelPage>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 80 : 0}
    >
      <ScrollView contentContainerStyle={{ paddingBottom: keyboardPadding }} className="flex-1 bg-background" contentContainerClassName="gap-4 p-4">
        <Text className="text-lg font-medium">Report an Issue</Text>
        {body}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
