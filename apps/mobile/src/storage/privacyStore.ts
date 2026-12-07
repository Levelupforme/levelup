import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'levelup.privacy.v1';

const PLACE_LABELS = ['home', 'work', 'church', 'gym', 'custom'] as const;

export type SavedPlaceLabel = (typeof PLACE_LABELS)[number];

export type SavedPlace = {
  id: string;
  label: SavedPlaceLabel;
  name: string;
  address: string;
};

export type PrivacyState = {
  sensitiveEnabled: boolean;
  places: SavedPlace[];
};

export type PrivacyRepository = {
  load: () => Promise<PrivacyState>;
  save: (state: PrivacyState) => Promise<void>;
};

export function defaultPrivacyState(): PrivacyState {
  return { sensitiveEnabled: false, places: [] };
}

function isSavedPlaceLabel(value: unknown): value is SavedPlaceLabel {
  return typeof value === 'string' && (PLACE_LABELS as readonly string[]).includes(value);
}

function parsePlace(value: unknown): SavedPlace | null {
  if (!value || typeof value !== 'object') return null;
  const place = value as Record<string, unknown>;
  if (typeof place.id !== 'string') return null;
  if (!isSavedPlaceLabel(place.label)) return null;
  if (typeof place.name !== 'string') return null;
  if (typeof place.address !== 'string') return null;
  return {
    id: place.id,
    label: place.label,
    name: place.name,
    address: place.address,
  };
}

export function parseStoredPrivacy(raw: string | null): PrivacyState {
  const fallback = defaultPrivacyState();
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
    const record = parsed as Record<string, unknown>;
    return {
      sensitiveEnabled: record.sensitiveEnabled === true,
      places: Array.isArray(record.places)
        ? record.places.map(parsePlace).filter((place): place is SavedPlace => place !== null)
        : [],
    };
  } catch {
    return fallback;
  }
}

export function createMemoryPrivacyRepository(seed?: PrivacyState): PrivacyRepository {
  let state = seed ? structuredClone(seed) : defaultPrivacyState();
  return {
    async load() {
      return structuredClone(state);
    },
    async save(next) {
      state = structuredClone(next);
    },
  };
}

export function createAsyncPrivacyRepository(): PrivacyRepository {
  return {
    async load() {
      const raw = await AsyncStorage.getItem(KEY);
      return parseStoredPrivacy(raw);
    },
    async save(state) {
      await AsyncStorage.setItem(KEY, JSON.stringify(state));
    },
  };
}
