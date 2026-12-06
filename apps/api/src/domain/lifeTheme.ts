export type LifeTheme = 'body' | 'mind' | 'spirit' | 'bond' | 'life';

const RULES: Array<{ theme: LifeTheme; patterns: RegExp[] }> = [
  { theme: 'body', patterns: [/운동|헬스|요가|런닝|산책|gym|run|workout|fitness|swim/i] },
  { theme: 'mind', patterns: [/공부|회의|작업|코딩|업무|work|study|meeting|code|read|독서/i] },
  { theme: 'spirit', patterns: [/명상|기도|회고|일기|성찰|마음|meditation|journal|diary|reflect/i] },
  { theme: 'bond', patterns: [/친구|가족|데이트|모임|커피|lunch|dinner|friend|family|call/i] },
];

export function classifyTheme(title: string): LifeTheme {
  const text = title.trim();
  for (const rule of RULES) {
    if (rule.patterns.some((re) => re.test(text))) return rule.theme;
  }
  return 'life';
}

export function normalizeTheme(value: unknown): LifeTheme {
  if (value === 'body' || value === 'mind' || value === 'spirit' || value === 'bond' || value === 'life') {
    return value;
  }
  if (value === 'personal') return 'life';
  if (value === 'work') return 'mind';
  return 'life';
}
