import { app } from '@azure/functions';
import { deleteUserData } from '../services/domain/linking';
import { authedHandler } from '../utils/handler';

app.http('deleteMyData', {
  methods: ['DELETE'],
  authLevel: 'anonymous',
  route: 'me/data',
  handler: authedHandler(async ({ userId, services }) => {
    await deleteUserData(services, userId);
    return { status: 204 };
  }),
});
