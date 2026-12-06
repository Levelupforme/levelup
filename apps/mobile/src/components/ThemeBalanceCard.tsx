import { StyleSheet, Text, View } from 'react-native';

import { LIFE_THEMES, themeLabel, THEME_META } from '../domain/lifeTheme';
import {
  formatMinutes,
  totalMinutes,
  type ThemeMinutes,
} from '../domain/themeTime';
import { colors, radii, shadows } from '../theme/tokens';

export function ThemeBalanceCard({
  title,
  map,
  footnote,
}: {
  title: string;
  map: ThemeMinutes;
  footnote?: string;
}) {
  const total = totalMinutes(map);
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.total}>{total === 0 ? '기록된 시간 없음' : `총 ${formatMinutes(total)}`}</Text>
      {LIFE_THEMES.map((theme) => {
        const mins = map[theme];
        const width = total === 0 ? 0 : Math.max(4, Math.round((mins / total) * 100));
        return (
          <View key={theme} style={styles.row}>
            <Text style={styles.label}>{themeLabel(theme)}</Text>
            <View style={styles.track}>
              <View
                style={[
                  styles.fill,
                  { width: `${width}%`, backgroundColor: THEME_META[theme].color },
                ]}
              />
            </View>
            <Text style={styles.mins}>{mins === 0 ? '-' : formatMinutes(mins)}</Text>
          </View>
        );
      })}
      {footnote ? <Text style={styles.footnote}>{footnote}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radii.card,
    gap: 10,
    padding: 18,
    ...shadows.soft,
  },
  title: { color: colors.text, fontSize: 16, fontWeight: '700' },
  total: { color: colors.textMuted, fontSize: 13, marginBottom: 4 },
  row: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  label: { color: colors.text, fontSize: 13, fontWeight: '600', width: 52 },
  track: {
    backgroundColor: colors.background,
    borderRadius: 999,
    flex: 1,
    height: 10,
    overflow: 'hidden',
  },
  fill: { borderRadius: 999, height: '100%' },
  mins: { color: colors.textMuted, fontSize: 12, textAlign: 'right', width: 64 },
  footnote: { color: colors.textMuted, fontSize: 12, lineHeight: 18, marginTop: 4 },
});
