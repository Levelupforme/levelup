import type { Hono } from 'hono';
import { z } from 'zod';

import { dwellSatisfied } from '../domain/gpsDwell.ts';
import type { AuthVars } from '../middleware/auth.ts';

const bodySchema = z.object({
  samples: z
    .array(
      z.object({
        lat: z.number(),
        lng: z.number(),
        atMs: z.number().int().nonnegative(),
      }),
    )
    .min(1),
  place: z.object({
    lat: z.number(),
    lng: z.number(),
    radiusM: z.number().positive(),
    dwellMinutes: z.number().positive(),
  }),
});

export function registerGpsRoutes(api: Hono<{ Variables: AuthVars }>) {
  api.post('/gps/dwell', async (c) => {
    const parsed = bodySchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'invalid_body' }, 400);
    const satisfied = dwellSatisfied(parsed.data.samples, parsed.data.place);
    return c.json({ ok: true, satisfied });
  });
}
