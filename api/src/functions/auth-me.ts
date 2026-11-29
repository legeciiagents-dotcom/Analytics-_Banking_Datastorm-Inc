import { app } from '@azure/functions';
import { authedHandler } from '../utils/handler';

app.http('authMe', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'auth/me',
  handler: authedHandler(async ({ userId, services }) => {
    const user = await services.auth.getCurrentUser(userId);
    return { status: 200, jsonBody: user };
  }),
});
