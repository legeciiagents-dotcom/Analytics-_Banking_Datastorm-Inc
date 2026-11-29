import { app } from '@azure/functions';
import { uuidParamSchema } from '../../../shared/schemas/validation';
import { parseParams } from '../middleware/validateRequest';
import { unlinkInstitution } from '../services/domain/linking';
import { authedHandler } from '../utils/handler';

app.http('deleteInstitution', {
  methods: ['DELETE'],
  authLevel: 'anonymous',
  route: 'institutions/{id}',
  handler: authedHandler(async ({ request, userId, services }) => {
    const { id } = parseParams(request, uuidParamSchema);
    await unlinkInstitution(services, userId, id);
    return { status: 204 };
  }),
});
