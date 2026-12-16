import * as React from 'react';
import { FlatList, Modal, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { ChevronDown } from '@/components/ui/icons';
import { Label } from '@/app.Commons/components/controls/label';
import { Text } from '@/app.Commons/components/controls/text';

export type SelectOption = { value: number; label: string };

type ValueSelectFieldProps<TFieldValues extends FieldValues> = {
  control: Control<TFieldValues>;
  /** Holds the selected option's numeric value. */
  name: FieldPath<TFieldValues>;
  label: string;
  labelClassName?: string;
  options: readonly SelectOption[];
  /** Shown as selected while the field holds no value. */
  defaultValue?: number;
  editable?: boolean;
};

/** Like SelectField, but the options carry a numeric value separate from the text shown. */
export function ValueSelectField<TFieldValues extends FieldValues>({
  control,
  name,
  label,
  labelClassName,
  options,
  defaultValue,
  editable = true,
}: ValueSelectFieldProps<TFieldValues>) {
  const [open, setOpen] = React.useState(false);

  return (
    <View className="gap-1.5">
      <Label nativeID={name} className={labelClassName}>{label}</Label>
      <Controller
        control={control}
        name={name}
        render={({ field }) => {
          const value = (field.value as number | null | undefined) ?? defaultValue;
          const selected = options.find((o) => o.value === value);
          return (
            <>
              <Pressable
                disabled={!editable}
                onPress={() => setOpen(true)}
                className={`native:h-12 h-10 flex-row items-center justify-between rounded-md border border-input bg-background px-3 ${editable ? '' : 'opacity-50'}`}
              >
                <Text>{selected?.label ?? ''}</Text>
                <ChevronDown className="text-muted-foreground" size={16} />
              </Pressable>
              <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
                <Pressable className="flex-1 justify-center bg-black/40 p-6" onPress={() => setOpen(false)}>
                  <SafeAreaView>
                    <View className="rounded-md bg-background">
                      <FlatList
                        data={options}
                        keyExtractor={(o) => String(o.value)}
                        renderItem={({ item }) => (
                          <Pressable
                            className="px-4 py-3"
                            onPress={() => {
                              field.onChange(item.value);
                              setOpen(false);
                            }}
                          >
                            <Text className={item.value === value ? 'font-semibold' : ''}>{item.label}</Text>
                          </Pressable>
                        )}
                      />
                    </View>
                  </SafeAreaView>
                </Pressable>
              </Modal>
            </>
          );
        }}
      />
    </View>
  );
}
