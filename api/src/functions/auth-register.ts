import { app } from '@azure/functions';
import { registerRequestSchema } from '../../../shared/schemas/validation';
import { parseBody } from '../middleware/validateRequest';
import { publicHandler } from '../utils/handler';

app.http('authRegister', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'auth/register',
  handler: publicHandler(async ({ request, services }) => {
    const input = await parseBody(request, registerRequestSchema);
    const user = await services.auth.createAccount(input);
    return { status: 201, jsonBody: user };
  }),
});
