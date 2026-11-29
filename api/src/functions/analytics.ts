import { app } from '@azure/functions';
import { getNetWorth } from '../services/domain/analytics';
import { authedHandler } from '../utils/handler';

app.http('netWorth', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'analytics/net-worth',
  handler: authedHandler(async ({ userId, services }) => ({
    status: 200,
    jsonBody: await getNetWorth(services.repositories, services.cache, userId),
  })),
});
