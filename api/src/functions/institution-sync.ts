import { app } from '@azure/functions';
import { uuidParamSchema } from '../../../shared/schemas/validation';
import type { SyncResponse } from '../../../shared/types/api';
import { parseParams } from '../middleware/validateRequest';
import { syncUserInstitution } from '../services/domain/sync';
import { authedHandler } from '../utils/handler';

app.http('syncInstitution', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'institutions/{id}/sync',
  handler: authedHandler(async ({ request, userId, services }) => {
    const { id } = parseParams(request, uuidParamSchema);
    await syncUserInstitution(services, userId, id);
    const body: SyncResponse = { status: 'accepted' };
    return { status: 202, jsonBody: body };
  }),
});
