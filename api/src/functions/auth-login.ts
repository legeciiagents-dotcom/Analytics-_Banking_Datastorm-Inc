import { app } from '@azure/functions';
import { loginRequestSchema } from '../../../shared/schemas/validation';
import { parseBody } from '../middleware/validateRequest';
import { publicHandler } from '../utils/handler';

app.http('authLogin', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'auth/login',
  handler: publicHandler(async ({ request, services }) => {
    const credentials = await parseBody(request, loginRequestSchema);
    const session = await services.auth.login(credentials);
    return { status: 200, jsonBody: session };
  }),
});
