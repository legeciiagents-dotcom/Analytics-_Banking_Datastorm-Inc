import { app } from '@azure/functions';
import { webhookParamSchema } from '../../../shared/schemas/validation';
import type { WebhookResponse } from '../../../shared/types/api';
import { BadRequestError } from '../errors/errorTypes';
import { markReconnectRequired, syncInstitutionRecord } from '../services/domain/sync';
import { getLogger } from '../utils/logger';
import { publicHandler } from '../utils/handler';

const logger = getLogger('webhook');

app.http('providerWebhook', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'webhooks/{provider}',
  handler: publicHandler(async ({ request, services }) => {
    const params = webhookParamSchema.safeParse(request.params);
    if (!params.success) throw new BadRequestError('Unknown provider');
    const provider = params.data.provider;

    const event = services.providers.get(provider).verifyWebhook({
      rawBody: await request.text(),
      headers: request.headers,
    });

    if (event.providerItemId && event.type !== 'ignored') {
      const institution = await services.repositories.institutions.findByProviderItem(provider, event.providerItemId);
      if (institution) {
        try {
          if (event.type === 'reconnect_required') await markReconnectRequired(services, institution);
          else await syncInstitutionRecord(services, institution);
        } catch (err) {
          // Acknowledge anyway: the provider would otherwise retry a webhook we already authenticated.
          logger.error({ err, provider, institutionId: institution.id }, 'Webhook processing failed');
        }
      }
    }
    const body: WebhookResponse = { received: true };
    return { status: 200, jsonBody: body };
  }),
});
