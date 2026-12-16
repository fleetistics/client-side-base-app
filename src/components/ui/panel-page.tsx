import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Text } from '@/app.Commons/components/controls/text';
import { BlueGradientBackground } from '@/components/ui/blue-gradient-background';
import { X } from '@/components/ui/icons';

/** Default space kept between the focused input and the opened keyboard. */
const KEYBOARD_EXTRA_MARGIN = 40;
/** Bottom padding of the scrollable content. */
const BOTTOM_PADDING = 48;

type PanelPageProps = {
  title: string;
  /** Called by the cross button in the header. */
  onBack: () => void;
  /** Disables the cross button (e.g. while submitting). */
  disabled?: boolean;
  /** Classes for the scrollable content container. */
  contentClassName?: string;
  /** Fixed content rendered below the scrollable form, inside the panel (e.g. action buttons). */
  footer?: ReactNode;
  /**
   * Space kept between the focused input and the keyboard. Raise it to also keep content below
   * the input (e.g. action buttons) above the keyboard.
   */
  keyboardBottomOffset?: number;
  children: ReactNode;
};

/**
 * Full-height white panel on the blue gradient with a title, a cross (back) button and a
 * keyboard-aware scrollable body. The panel itself stays put; only the body scrolls.
 */
export function PanelPage({
  title,
  onBack,
  disabled,
  contentClassName = 'gap-2.5 p-4',
  footer,
  keyboardBottomOffset = KEYBOARD_EXTRA_MARGIN,
  children,
}: PanelPageProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  return (
    <BlueGradientBackground>
      <View
        style={{
          flex: 1,
          paddingHorizontal: 20,
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + 16,
        }}
      >
        <View className="flex-1 overflow-hidden rounded-[20px] bg-card shadow-lg">
          <View className="items-center justify-center px-12 pb-1 pt-4">
            <Text className="text-center text-xl font-semibold text-card-foreground">
              {title}
            </Text>
            <Pressable
              className="absolute right-3 top-3 h-9 w-9 items-center justify-center"
              hitSlop={8}
              onPress={onBack}
              disabled={disabled}
              accessibilityRole="button"
              accessibilityLabel={t('Close')}
            >
              <X size={22} className="text-muted-foreground" />
            </Pressable>
          </View>
          {/* Adds keyboard-height space at the bottom while the keyboard is open (the panel keeps its
              size) and scrolls the focused input above the keyboard. Same on iOS and Android. */}
          <KeyboardAwareScrollView
            bottomOffset={keyboardBottomOffset}
            contentContainerStyle={{ flexGrow: 1, paddingBottom: BOTTOM_PADDING }}
            keyboardShouldPersistTaps="handled"
          >
            {/* Plain View for the classes: NativeWind does not map contentContainerClassName on this component. */}
            <View className={`grow ${contentClassName}`}>
              {children}
            </View>
          </KeyboardAwareScrollView>
          {footer}
        </View>
      </View>
    </BlueGradientBackground>
  );
}
