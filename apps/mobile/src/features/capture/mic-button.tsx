import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useEffect } from 'react';

import { Txt } from '@/components/ui/txt';
import { Motion, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const SIZE = 104;
const PULSE_MS = 1100;

interface MicButtonProps {
  listening: boolean;
  disabled?: boolean;
  onPress: () => void;
}

export function MicButton({ listening, disabled = false, onPress }: MicButtonProps) {
  const theme = useTheme();
  const pulse = useSharedValue(0);

  useEffect(() => {
    pulse.set(
      listening
      ? withRepeat(withTiming(1, { duration: PULSE_MS }), -1, false)
      : withTiming(0, { duration: Motion.fast }),
    );
  }, [listening, pulse]);

  const halo = useAnimatedStyle(() => ({
    opacity: listening ? 0.35 * (1 - pulse.get()) : 0,
    transform: [{ scale: 1 + pulse.get() * 0.6 }],
  }));

  return (
    <View style={styles.wrap}>
      <View style={styles.stage}>
        <Animated.View style={[styles.halo, { backgroundColor: theme.accent }, halo]} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={listening ? 'Stop dictation' : 'Dictate a sentence'}
          accessibilityState={{ disabled, selected: listening }}
          disabled={disabled}
          onPress={onPress}
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: listening ? theme.accent : theme.surface, borderColor: theme.accent },
            pressed && styles.pressed,
            disabled && styles.disabled,
          ]}>
          <SymbolView
            name={listening ? 'stop.fill' : 'mic.fill'}
            size={36}
            tintColor={listening ? theme.onAccent : theme.accent}
            fallback={<Txt color={listening ? 'onAccent' : 'accent'}>{listening ? 'Stop' : 'Mic'}</Txt>}
          />
        </Pressable>
      </View>
      <Txt variant="caption">{listening ? 'Listening… tap to finish' : 'Tap and read the sentence aloud'}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: Spacing.three },
  stage: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', width: SIZE, height: SIZE, borderRadius: Radius.pill },
  button: {
    width: SIZE,
    height: SIZE,
    borderRadius: Radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { transform: [{ scale: 0.95 }] },
  disabled: { opacity: 0.4 },
});
