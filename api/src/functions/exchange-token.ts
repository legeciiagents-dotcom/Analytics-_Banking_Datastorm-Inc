import { app } from '@azure/functions';
import { exchangeLinkRequestSchema } from '../../../shared/schemas/validation';
import { parseBody } from '../middleware/validateRequest';
import { linkInstitution } from '../services/domain/linking';
import { authedHandler } from '../utils/handler';

app.http('exchangeToken', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'links/exchange',
  handler: authedHandler(async ({ request, userId, services }) => {
    const input = await parseBody(request, exchangeLinkRequestSchema);
    const institution = await linkInstitution(services, userId, input.provider, input.publicToken);
    return { status: 201, jsonBody: institution };
  }),
});
