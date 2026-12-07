import { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, gradients } from '../theme/tokens';

export function ScreenBackdrop({
  children,
  variant = 'screen',
}: {
  children: ReactNode;
  variant?: 'screen' | 'assistant';
}) {
  const colorsForVariant = variant === 'assistant' ? gradients.assistant : gradients.screen;

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[...colorsForVariant]}
        end={{ x: 0.3, y: 1 }}
        locations={variant === 'assistant' ? [0, 0.5, 1] : [0, 0.45, 1]}
        start={{ x: 0, y: 0 }}
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView style={styles.safe} edges={['top']}>
        {children}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: colors.background,
    flex: 1,
  },
  safe: {
    flex: 1,
  },
});
