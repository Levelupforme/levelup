import { Prisma } from '@prisma/client';
import type { Hono } from 'hono';
import { z } from 'zod';
import { prisma } from '../db.ts';
import type { AuthVars } from '../middleware/auth.ts';

const DOC_FIELDS = ['schedules', 'progress', 'reviews', 'quests'] as const;

type DocField = (typeof DOC_FIELDS)[number];

const docSelect = {
  schedulesJson: true,
  progressJson: true,
  reviewsJson: true,
  questsJson: true,
  schedulesUpdatedAt: true,
  progressUpdatedAt: true,
  reviewsUpdatedAt: true,
  questsUpdatedAt: true,
} as const;

type DocRecord = {
  schedulesJson: Prisma.JsonValue | null;
  progressJson: Prisma.JsonValue | null;
  reviewsJson: Prisma.JsonValue | null;
  questsJson: Prisma.JsonValue | null;
  schedulesUpdatedAt: Date | null;
  progressUpdatedAt: Date | null;
  reviewsUpdatedAt: Date | null;
  questsUpdatedAt: Date | null;
};

type StoredDoc = {
  data: Prisma.JsonValue;
  updatedAt: Date | null;
};

const bodySchema = z.object({
  data: z.json(),
  clientUpdatedAt: z
    .string()
    .refine((value) => !Number.isNaN(Date.parse(value)))
    .optional(),
});

const emptyDoc = { data: null, updatedAt: null };

function readDoc(user: DocRecord, field: DocField): StoredDoc {
  switch (field) {
    case 'schedules':
      return { data: user.schedulesJson ?? null, updatedAt: user.schedulesUpdatedAt };
    case 'progress':
      return { data: user.progressJson ?? null, updatedAt: user.progressUpdatedAt };
    case 'reviews':
      return { data: user.reviewsJson ?? null, updatedAt: user.reviewsUpdatedAt };
    case 'quests':
      return { data: user.questsJson ?? null, updatedAt: user.questsUpdatedAt };
  }
}

function writeDoc(
  field: DocField,
  json: Prisma.InputJsonValue | typeof Prisma.DbNull,
  updatedAt: Date,
): Prisma.UserUpdateInput {
  switch (field) {
    case 'schedules':
      return { schedulesJson: json, schedulesUpdatedAt: updatedAt };
    case 'progress':
      return { progressJson: json, progressUpdatedAt: updatedAt };
    case 'reviews':
      return { reviewsJson: json, reviewsUpdatedAt: updatedAt };
    case 'quests':
      return { questsJson: json, questsUpdatedAt: updatedAt };
  }
}

function toJsonInput(data: z.infer<typeof bodySchema>['data']): Prisma.InputJsonValue | typeof Prisma.DbNull {
  if (data === null) return Prisma.DbNull;
  return data as Prisma.InputJsonValue;
}

function stampFor(clientUpdatedAt?: string): Date {
  const now = new Date();
  if (!clientUpdatedAt) return now;
  const client = new Date(clientUpdatedAt);
  return client.getTime() > now.getTime() ? client : now;
}

function present(doc: StoredDoc) {
  return {
    data: doc.data ?? null,
    updatedAt: doc.updatedAt?.toISOString() ?? null,
  };
}

function isMissingUser(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025';
}

async function getDoc(userId: string, field: DocField): Promise<StoredDoc | null> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: docSelect });
  if (!user) return null;
  return readDoc(user, field);
}

async function putDoc(userId: string, field: DocField, data: z.infer<typeof bodySchema>['data'], clientUpdatedAt?: string) {
  const updatedAt = stampFor(clientUpdatedAt);
  try {
    const user = await prisma.user.update({
      where: { id: userId },
      data: writeDoc(field, toJsonInput(data), updatedAt),
      select: docSelect,
    });
    return readDoc(user, field);
  } catch (err) {
    if (isMissingUser(err)) return null;
    throw err;
  }
}

export function registerSyncRoutes(api: Hono<{ Variables: AuthVars }>) {
  for (const field of DOC_FIELDS) {
    api.get(`/${field}`, async (c) => {
      const doc = await getDoc(c.get('userId'), field);
      if (!doc) return c.json(emptyDoc, 404);
      const body = present(doc);
      if (body.data === null && body.updatedAt === null) return c.json(emptyDoc, 404);
      return c.json(body);
    });

    api.put(`/${field}`, async (c) => {
      const parsed = bodySchema.safeParse(await c.req.json().catch(() => null));
      if (!parsed.success) return c.json({ error: 'invalid_body' }, 400);
      const doc = await putDoc(c.get('userId'), field, parsed.data.data, parsed.data.clientUpdatedAt);
      if (!doc) return c.json({ error: 'not_found' }, 404);
      return c.json(present(doc));
    });
  }
}
