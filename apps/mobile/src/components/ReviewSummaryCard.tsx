import { StyleSheet, Text, View } from 'react-native';

import type { DayMetrics } from '../domain/review';
import { colors, radii } from '../theme/tokens';
import { SoftCard } from './SoftCard';

const rows = [
  { key: 'planRate', label: '계획률' },
  { key: 'completionRate', label: '이행률' },
  { key: 'onTimeRate', label: '정시율' },
] as const;

function percentText(rate: number) {
  const safe = Number.isFinite(rate) ? Math.max(0, Math.min(1, rate)) : 0;
  return `${Math.round(safe * 100)}%`;
}

export function ReviewSummaryCard({ metrics }: { metrics: DayMetrics }) {
  return (
    <SoftCard style={styles.card}>
      {rows.map((row) => {
        const rate = metrics[row.key];
        const safe = Number.isFinite(rate) ? Math.max(0, Math.min(1, rate)) : 0;
        const label = percentText(rate);
        return (
          <View accessibilityLabel={`${row.label} ${label}`} key={row.key} style={styles.row}>
            <View style={styles.labelRow}>
              <Text style={styles.label}>{row.label}</Text>
              <Text style={styles.value}>{label}</Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${safe * 100}%` }]} />
            </View>
          </View>
        );
      })}
    </SoftCard>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 16,
  },
  row: {
    gap: 8,
  },
  labelRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  label: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
  },
  value: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
  },
  track: {
    backgroundColor: colors.lavender,
    borderRadius: radii.pill,
    height: 10,
    overflow: 'hidden',
    width: '100%',
  },
  fill: {
    backgroundColor: colors.accentBlue,
    borderRadius: radii.pill,
    height: '100%',
  },
});
