import { app } from '@azure/functions';
import { uuidParamSchema } from '../../../shared/schemas/validation';
import { NotFoundError } from '../errors/errorTypes';
import { parseParams } from '../middleware/validateRequest';
import { authedHandler } from '../utils/handler';

app.http('getAccount', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'accounts/{id}',
  handler: authedHandler(async ({ request, userId, services }) => {
    const { id } = parseParams(request, uuidParamSchema);
    const account = await services.repositories.accounts.findForUser(userId, id);
    if (!account) throw new NotFoundError('Account', id);
    return { status: 200, jsonBody: account };
  }),
});
