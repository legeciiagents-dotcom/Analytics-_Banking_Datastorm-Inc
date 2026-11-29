import { app } from '@azure/functions';
import { openApiSpec } from '../utils/openApiSpec';
import { publicHandler } from '../utils/handler';

app.http('openapi', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'openapi.json',
  handler: publicHandler(async () => ({ status: 200, jsonBody: openApiSpec })),
});
