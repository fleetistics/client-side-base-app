import * as React from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/app.Commons/components/controls/text';
import { ChevronDown, type LucideIcon } from '@/components/ui/icons';
import { cn } from '@/uiColorScheme/utils';

type CollapsibleSectionProps = {
  icon: LucideIcon;
  title: string;
  /** Small text on the right of the header, e.g. "5 fields". */
  subtitle?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
};

/**
 * Bordered section with an icon header that expands / collapses its content. The children stay
 * mounted while collapsed, so react-hook-form fields keep their values and registration.
 */
export function CollapsibleSection({ icon: Icon, title, subtitle, defaultOpen = false, children }: CollapsibleSectionProps) {
  const [open, setOpen] = React.useState(defaultOpen);
  return (
    <View className="rounded-xl border border-input bg-card">
      <Pressable
        onPress={() => setOpen((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        className="flex-row items-center gap-2.5 px-3 py-2.5"
      >
        <View className="h-7 w-7 items-center justify-center rounded-lg bg-primary/10">
          <Icon className="text-primary" size={16} />
        </View>
        <Text className="text-sm font-bold">{title}</Text>
        {subtitle ? <Text className="ml-auto text-xs text-muted-foreground">{subtitle}</Text> : <View className="ml-auto" />}
        <ChevronDown className="text-muted-foreground" size={16} />
      </Pressable>
      <View className={cn('gap-2.5 px-3 pb-3', !open && 'hidden')}>{children}</View>
    </View>
  );
}
