import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../db.ts';
import {
  emptyAssistantMemory,
  type AssistantMemory,
  type AssistantMemoryStore,
} from './types.ts';

export const assistantPreferencesSchema = z.object({
  preferredFocusWindows: z.array(z.string()),
  needsBufferBetweenEvents: z.boolean(),
  weekendRestPreferred: z.boolean(),
  notes: z.array(z.string()),
});

export const assistantGoalSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  targetOutcome: z.string().optional(),
  deadlineISO: z.string().optional(),
  weeklyTargetMinutes: z.number().finite().nonnegative().optional(),
  milestones: z.array(z.string()),
  createdAt: z.string().min(1),
});

export const assistantMemorySchema = z.object({
  preferences: assistantPreferencesSchema,
  goals: z.array(assistantGoalSchema),
  recentDismissals: z.array(z.string()),
});

function cloneMemory(memory: AssistantMemory): AssistantMemory {
  return structuredClone(memory);
}

export function normalizeAssistantMemory(raw: unknown): AssistantMemory {
  const parsed = assistantMemorySchema.safeParse(raw);
  if (!parsed.success) {
    return emptyAssistantMemory();
  }
  return cloneMemory(parsed.data);
}

export class InMemoryAssistantMemoryStore implements AssistantMemoryStore {
  private readonly store = new Map<string, { memory: AssistantMemory; updatedAt: string }>();

  async get(userId: string): Promise<{ memory: AssistantMemory; updatedAt: string | null }> {
    const entry = this.store.get(userId);
    if (!entry) {
      return { memory: emptyAssistantMemory(), updatedAt: null };
    }
    return {
      memory: cloneMemory(entry.memory),
      updatedAt: entry.updatedAt,
    };
  }

  async save(
    userId: string,
    memory: AssistantMemory,
  ): Promise<{ memory: AssistantMemory; updatedAt: string }> {
    const normalized = normalizeAssistantMemory(memory);
    const updatedAt = new Date().toISOString();
    this.store.set(userId, { memory: cloneMemory(normalized), updatedAt });
    return {
      memory: cloneMemory(normalized),
      updatedAt,
    };
  }

  async clear(userId: string): Promise<void> {
    this.store.delete(userId);
  }
}

type PrismaUserMemoryDelegate = {
  findUnique(args: {
    where: { id: string };
    select: { assistantMemoryJson: true; assistantMemoryUpdatedAt: true };
  }): Promise<{
    assistantMemoryJson: Prisma.JsonValue | null;
    assistantMemoryUpdatedAt: Date | null;
  } | null>;
  update(args: {
    where: { id: string };
    data: {
      assistantMemoryJson: Prisma.InputJsonValue | typeof Prisma.DbNull;
      assistantMemoryUpdatedAt: Date | null;
    };
    select?: { assistantMemoryJson: true; assistantMemoryUpdatedAt: true };
  }): Promise<{
    assistantMemoryJson: Prisma.JsonValue | null;
    assistantMemoryUpdatedAt: Date | null;
  }>;
};

type PrismaMemoryClient = {
  user: PrismaUserMemoryDelegate;
};

const FALLBACK_PRISMA_CODES = new Set([
  'P1000',
  'P1001',
  'P1002',
  'P1003',
  'P1008',
  'P1017',
  'P2021',
  'P2022',
  'P2025',
]);

function isRecoverablePrismaError(err: unknown): boolean {
  if (err instanceof Prisma.PrismaClientInitializationError) {
    return true;
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    return FALLBACK_PRISMA_CODES.has(err.code);
  }
  if (err && typeof err === 'object') {
    const code = (err as { code?: unknown }).code;
    if (typeof code === 'string') {
      if (FALLBACK_PRISMA_CODES.has(code)) return true;
      if (code === 'ECONNREFUSED' || code === 'ENOTFOUND' || code === 'ETIMEDOUT') return true;
    }
    const message = (err as { message?: unknown }).message;
    if (
      typeof message === 'string' &&
      /can't reach database|environment variable not found: database_url|econnrefused|record to update not found/i.test(
        message,
      )
    ) {
      return true;
    }
  }
  return false;
}

function isFallbackAllowed(): boolean {
  return process.env.ASSISTANT_MEMORY_FALLBACK_IN_MEMORY !== '0';
}

export class PrismaAssistantMemoryStore implements AssistantMemoryStore {
  private readonly db: PrismaMemoryClient;
  private readonly fallback: InMemoryAssistantMemoryStore;

  constructor(
    db: PrismaMemoryClient = prisma as unknown as PrismaMemoryClient,
    fallback: InMemoryAssistantMemoryStore = new InMemoryAssistantMemoryStore(),
  ) {
    this.db = db;
    this.fallback = fallback;
  }

  async get(userId: string): Promise<{ memory: AssistantMemory; updatedAt: string | null }> {
    if (!process.env.DATABASE_URL && isFallbackAllowed()) {
      return this.fallback.get(userId);
    }

    try {
      const user = await this.db.user.findUnique({
        where: { id: userId },
        select: { assistantMemoryJson: true, assistantMemoryUpdatedAt: true },
      });
      if (!user) {
        if (isFallbackAllowed()) {
          return this.fallback.get(userId);
        }
        return { memory: emptyAssistantMemory(), updatedAt: null };
      }
      return {
        memory: normalizeAssistantMemory(user.assistantMemoryJson),
        updatedAt: user.assistantMemoryUpdatedAt ? user.assistantMemoryUpdatedAt.toISOString() : null,
      };
    } catch (err) {
      if (isFallbackAllowed() && isRecoverablePrismaError(err)) {
        return this.fallback.get(userId);
      }
      throw err;
    }
  }

  async save(
    userId: string,
    memory: AssistantMemory,
  ): Promise<{ memory: AssistantMemory; updatedAt: string }> {
    const normalized = normalizeAssistantMemory(memory);
    if (!process.env.DATABASE_URL && isFallbackAllowed()) {
      return this.fallback.save(userId, normalized);
    }

    const now = new Date();
    try {
      const user = await this.db.user.update({
        where: { id: userId },
        data: {
          assistantMemoryJson: normalized as Prisma.InputJsonValue,
          assistantMemoryUpdatedAt: now,
        },
        select: { assistantMemoryJson: true, assistantMemoryUpdatedAt: true },
      });
      return {
        memory: normalizeAssistantMemory(user.assistantMemoryJson),
        updatedAt: (user.assistantMemoryUpdatedAt ?? now).toISOString(),
      };
    } catch (err) {
      if (isFallbackAllowed() && isRecoverablePrismaError(err)) {
        return this.fallback.save(userId, normalized);
      }
      throw err;
    }
  }

  async clear(userId: string): Promise<void> {
    if (!process.env.DATABASE_URL && isFallbackAllowed()) {
      await this.fallback.clear(userId);
      return;
    }

    try {
      await this.db.user.update({
        where: { id: userId },
        data: {
          assistantMemoryJson: Prisma.DbNull,
          assistantMemoryUpdatedAt: null,
        },
      });
      await this.fallback.clear(userId);
    } catch (err) {
      if (isFallbackAllowed() && isRecoverablePrismaError(err)) {
        await this.fallback.clear(userId);
        return;
      }
      throw err;
    }
  }
}

export function createDefaultMemoryStore(): AssistantMemoryStore {
  if (!process.env.DATABASE_URL) {
    return new InMemoryAssistantMemoryStore();
  }
  return new PrismaAssistantMemoryStore();
}
