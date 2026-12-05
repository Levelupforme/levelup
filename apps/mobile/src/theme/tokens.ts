export const colors = {
  background: '#F5F6FA',
  card: '#FFFFFF',
  text: '#1C1C1E',
  textMuted: '#8E8E93',
  accentBlue: '#5B8CFF',
  lavender: '#C7B8FF',
  peach: '#FFC6A8',
  completed: '#34C759',
  inProgress: '#5B8CFF',
  remaining: '#C7C7CC',
  danger: '#FF3B30',
  tabInactive: '#A0A4B8',
} as const;

export const radii = {
  card: 20,
  pill: 999,
  plus: 28,
} as const;

export const shadows = {
  soft: {
    shadowColor: '#A8B0D0',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 4,
  },
} as const;
