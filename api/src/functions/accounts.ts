import { app } from '@azure/functions';
import { authedHandler } from '../utils/handler';

app.http('listAccounts', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'accounts',
  handler: authedHandler(async ({ userId, services }) => ({
    status: 200,
    jsonBody: await services.repositories.accounts.listForUser(userId),
  })),
});
