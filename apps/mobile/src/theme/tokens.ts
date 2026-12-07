export const colors = {
  background: '#EEF0F8',
  backgroundEnd: '#F7EDE8',
  card: '#FFFFFF',
  text: '#1C1C1E',
  textMuted: '#8E8E93',
  chipActive: '#1C1C1E',
  accentBlue: '#6B8CFF',
  lavender: '#C9C3FF',
  peach: '#FFD0B8',
  completed: '#34C759',
  inProgress: '#6B8CFF',
  remaining: '#D1D1D6',
  danger: '#FF3B30',
  tabInactive: '#A0A4B8',
  nowLine: '#FF3B30',
} as const;

export const radii = {
  card: 24,
  pill: 999,
  plus: 32,
} as const;

export const shadows = {
  soft: {
    shadowColor: '#9AA3C7',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
    elevation: 5,
  },
  plus: {
    shadowColor: '#6B8CFF',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.35,
    shadowRadius: 18,
    elevation: 8,
  },
} as const;

export const gradients = {
  screen: ['#E2E5FF', '#F2F3FB', '#F7F7FA'] as const,
  assistant: ['#FBE9E2', '#F2EDFA', '#E5E6FB'] as const,
  fab: ['#A3B4FF', '#7B93FF', '#6378F2'] as const,
} as const;
