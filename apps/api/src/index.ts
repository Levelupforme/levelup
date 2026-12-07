import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { loadLocalEnvFiles } from './assistant/loadEnv.ts';

loadLocalEnvFiles();

const port = Number(process.env.PORT ?? 8787);
const app = createApp();
serve({ fetch: app.fetch, port }, (info) => {
  console.log(`LevelUp API listening on ${info.port}`);
});
