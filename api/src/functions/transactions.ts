import { app } from '@azure/functions';
import { transactionQuerySchema, uuidParamSchema } from '../../../shared/schemas/validation';
import type { TransactionPage } from '../../../shared/types/api';
import { NotFoundError } from '../errors/errorTypes';
import { parseParams, parseQuery } from '../middleware/validateRequest';
import { authedHandler } from '../utils/handler';

app.http('listTransactions', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'accounts/{id}/transactions',
  handler: authedHandler(async ({ request, userId, services }) => {
    const { id } = parseParams(request, uuidParamSchema);
    const query = parseQuery(request, transactionQuerySchema);
    const account = await services.repositories.accounts.findForUser(userId, id);
    if (!account) throw new NotFoundError('Account', id);
    const page: TransactionPage = await services.repositories.transactions.pageForAccount(userId, id, query);
    return { status: 200, jsonBody: page };
  }),
});
