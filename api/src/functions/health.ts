import { app } from '@azure/functions';
import type { HealthResponse, HealthStatus } from '../../../shared/types/api';
import { publicHandler } from '../utils/handler';

const ESSENTIAL = ['database', 'storage'];
const ALL = ['database', 'storage', 'cache'];

function summarize(services: Record<string, boolean>): HealthStatus {
  if (ALL.every((name) => services[name])) return 'healthy';
  // Redis is an Enhancement: only losing every Essential service makes the app unusable.
  return ESSENTIAL.some((name) => services[name]) ? 'degraded' : 'unhealthy';
}

app.http('health', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'health',
  handler: publicHandler(async (ctx) => {
    const services: Record<string, boolean> = Object.fromEntries(ALL.map((name) => [name, false]));
    try {
      const { database, storage, cache } = ctx.services;
      const checks = { database, storage, cache };
      await Promise.all(
        ALL.map(async (name) => {
          services[name] = await checks[name as keyof typeof checks].healthCheck().catch(() => false);
        }),
      );
    } catch {
      // Startup/configuration failure: every service stays reported as down.
    }
    const status = summarize(services);
    const body: HealthResponse = { status, services };
    return { status: status === 'unhealthy' ? 503 : 200, jsonBody: body };
  }),
});
