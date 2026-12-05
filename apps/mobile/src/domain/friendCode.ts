const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Deterministic 8-char invite code from a stable id string. */
export function friendCodeFromId(id: string): string {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  let n = hash >>> 0;
  let out = '';
  for (let i = 0; i < 8; i += 1) {
    out += ALPHABET[n % ALPHABET.length];
    n = Math.floor(n / ALPHABET.length) ^ (hash >>> (i + 1));
  }
  return out;
}

export function normalizeFriendCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function isValidFriendCode(raw: string): boolean {
  const code = normalizeFriendCode(raw);
  return code.length === 8 && [...code].every((c) => ALPHABET.includes(c));
}

export type PublicFriendProfile = {
  code: string;
  displayName: string;
  level: number;
  stickers: string[];
  skinId: string;
};

export function buildPublicProfile(input: {
  userId: string;
  displayName?: string;
  level: number;
  stickers: string[];
}): PublicFriendProfile {
  return {
    code: friendCodeFromId(input.userId),
    displayName: input.displayName?.trim() || 'LevelUp 친구',
    level: input.level,
    stickers: input.stickers.slice(0, 12),
    skinId: 'default',
  };
}
