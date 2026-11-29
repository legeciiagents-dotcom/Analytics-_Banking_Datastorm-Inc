import { app } from '@azure/functions';
import { authedHandler } from '../utils/handler';

app.http('listInstitutions', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'institutions',
  handler: authedHandler(async ({ userId, services }) => ({
    status: 200,
    jsonBody: await services.repositories.institutions.listForUser(userId),
  })),
});
