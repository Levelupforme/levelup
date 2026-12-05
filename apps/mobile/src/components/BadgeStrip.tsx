import { StyleSheet, Text, View } from 'react-native';

import { badgeSlots } from '../domain/badges';
import { colors, radii, shadows } from '../theme/tokens';

export function BadgeStrip({ stickerIds }: { stickerIds: string[] }) {
  const slots = badgeSlots(stickerIds);
  const ownedCount = slots.filter((s) => s.owned).length;

  return (
    <View accessibilityLabel={`수집 뱃지 ${ownedCount}개`} style={styles.wrap}>
      <Text style={styles.title}>내 뱃지</Text>
      <View style={styles.row}>
        {slots.map((badge) => (
          <View
            key={badge.id}
            accessibilityLabel={badge.owned ? `${badge.label} 획득` : `${badge.label} 잠김, ${badge.hint}`}
            style={[styles.badge, badge.owned ? styles.badgeOwned : styles.badgeLocked]}
          >
            <Text style={[styles.emoji, !badge.owned && styles.emojiLocked]}>{badge.owned ? badge.emoji : '·'}</Text>
            <Text style={[styles.label, !badge.owned && styles.labelLocked]} numberOfLines={1}>
              {badge.owned ? badge.label : badge.hint}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 10,
  },
  title: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  badge: {
    alignItems: 'center',
    borderRadius: radii.card,
    flex: 1,
    gap: 4,
    minHeight: 64,
    justifyContent: 'center',
    paddingHorizontal: 4,
    paddingVertical: 10,
    ...shadows.soft,
  },
  badgeOwned: {
    backgroundColor: colors.card,
  },
  badgeLocked: {
    backgroundColor: 'rgba(255,255,255,0.55)',
  },
  emoji: {
    fontSize: 20,
  },
  emojiLocked: {
    color: colors.textMuted,
    fontSize: 18,
    fontWeight: '700',
  },
  label: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  labelLocked: {
    color: colors.textMuted,
    fontWeight: '600',
  },
});
