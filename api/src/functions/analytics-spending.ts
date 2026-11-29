import { app } from '@azure/functions';
import { spendingQuerySchema } from '../../../shared/schemas/validation';
import { parseQuery } from '../middleware/validateRequest';
import { getSpending } from '../services/domain/analytics';
import { authedHandler } from '../utils/handler';

app.http('spending', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'analytics/spending',
  handler: authedHandler(async ({ request, userId, services }) => {
    const { period } = parseQuery(request, spendingQuerySchema);
    return {
      status: 200,
      jsonBody: await getSpending(services.repositories, services.cache, userId, period),
    };
  }),
});
