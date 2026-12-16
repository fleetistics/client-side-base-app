import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/app.Commons/components/controls/button';
import { Text } from '@/app.Commons/components/controls/text';
import { BlueGradientBackground } from '@/components/ui/blue-gradient-background';
import { APP_CONFIG } from '@/client-side.Impl/config/app-config';
import type { ScreenProps } from '@/navigator/pages-config';

export function FirstChoicePage({ navigation }: ScreenProps<'FirstChoicePage'>) {
  const insets = useSafeAreaInsets();

  return (
    <BlueGradientBackground>
      <ScrollView
        contentContainerClassName="grow justify-center px-5"
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }}
      >
        <View className="items-center rounded-[20px] bg-card px-6 pb-6 pt-7 shadow-lg">
          <Text className="mb-8 mt-3 text-center text-3xl font-bold text-card-foreground">{APP_CONFIG.APP_NAME}</Text>
          <Button className="h-14 w-full rounded-xl" onPress={() => navigation.navigate('CreateMissionPage')}>
            <Text className="text-base font-bold">Create New Team</Text>
          </Button>
          <Button
            variant="outline"
            className="mt-3 h-14 w-full rounded-xl border-2 border-primary bg-card"
            onPress={() => navigation.navigate('JoinMissionYourInfoPage')}
          >
            <Text className="text-base font-bold text-primary">Join Existing Team</Text>
          </Button>
        </View>
      </ScrollView>
    </BlueGradientBackground>
  );
}
