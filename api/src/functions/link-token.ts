import { app } from '@azure/functions';
import { linkTokenRequestSchema } from '../../../shared/schemas/validation';
import type { LinkTokenResponse } from '../../../shared/types/api';
import { parseBody } from '../middleware/validateRequest';
import { authedHandler } from '../utils/handler';

app.http('linkToken', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'links/token',
  handler: authedHandler(async ({ request, userId, services }) => {
    const input = await parseBody(request, linkTokenRequestSchema);
    const result = await services.providers
      .get(input.provider)
      .createLinkToken({ userId, institutionId: input.institutionId });
    const body: LinkTokenResponse = { linkToken: result.linkToken, expiresAt: result.expiresAt };
    return { status: 200, jsonBody: body };
  }),
});
