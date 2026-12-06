export const LIFE_THEMES = ['body', 'mind', 'spirit', 'bond', 'life'] as const;
export type LifeTheme = (typeof LIFE_THEMES)[number];

/** @deprecated use LifeTheme — kept as alias while migrating call sites */
export type ScheduleCategory = LifeTheme;

export const THEME_META: Record<LifeTheme, { label: string; color: string }> = {
  body: { label: 'Body', color: '#34C759' },
  mind: { label: 'Mind', color: '#6B8CFF' },
  spirit: { label: 'Spirit', color: '#AF52DE' },
  bond: { label: 'Bond', color: '#FF9F0A' },
  life: { label: 'Life', color: '#8E8E93' },
};

const RULES: { theme: LifeTheme; patterns: RegExp[] }[] = [
  {
    theme: 'body',
    patterns: [/운동|헬스|요가|필라테스|러닝|산책|걷기|수영|수면|잠|식사|밥|아침|점심|저녁|gym|workout|run|sleep|meal|breakfast|lunch|dinner/i],
  },
  {
    theme: 'mind',
    patterns: [/공부|학습|독서|책|회의|미팅|업무|일\b|코딩|작업|딥워크|보고서|study|work|meeting|read|code|focus/i],
  },
  {
    theme: 'spirit',
    patterns: [/명상|기도|회고|일기|성찰|마음|호흡|meditation|journal|diary|review|reflect|기도/i],
  },
  {
    theme: 'bond',
    patterns: [/친구|가족|데이트|약속|모임|통화|만나|식사\s*약속|friend|family|date|call|hang/i],
  },
];

export function isLifeTheme(value: unknown): value is LifeTheme {
  return typeof value === 'string' && (LIFE_THEMES as readonly string[]).includes(value);
}

/** Map legacy personal/work (and unknown) into the 5 life themes. */
export function normalizeTheme(value: unknown): LifeTheme {
  if (isLifeTheme(value)) return value;
  if (value === 'work') return 'mind';
  if (value === 'personal') return 'life';
  return 'life';
}

export function themeLabel(theme: LifeTheme): string {
  return THEME_META[theme].label;
}

export function themeColor(theme: LifeTheme): string {
  return THEME_META[normalizeTheme(theme)].color;
}

/**
 * Auto-classify a schedule title into a life theme.
 * First matching rule wins; default is `life` (생활/기타).
 */
export function classifyTheme(title: string): LifeTheme {
  const text = title.trim();
  if (!text) return 'life';
  for (const rule of RULES) {
    if (rule.patterns.some((re) => re.test(text))) return rule.theme;
  }
  return 'life';
}
