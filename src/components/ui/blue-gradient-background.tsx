import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

export const GRADIENT_TOP = '#2563EB';
export const GRADIENT_BOTTOM = '#1B2F85';

/**
 * Full-size vertical blue gradient (the app's brand background). Children are laid out on top of
 * it; the root fills its parent (flex: 1), override with `style` if needed.
 */
export function BlueGradientBackground(props: { children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.root, props.style]}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <LinearGradient id="blue-gradient-bg" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={GRADIENT_TOP} />
            <Stop offset="1" stopColor={GRADIENT_BOTTOM} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#blue-gradient-bg)" />
      </Svg>
      {props.children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: GRADIENT_TOP },
});
