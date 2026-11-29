type Json = Record<string, unknown>;

const ref = (name: string): Json => ({ $ref: `#/components/schemas/${name}` });
const json = (schema: Json): Json => ({ content: { 'application/json': { schema } } });
const errors = (...codes: string[]): Json =>
  Object.fromEntries(codes.map((code) => [code, { description: `Error ${code}`, ...json(ref('ErrorResponse')) }]));
const idParam: Json = { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } };
const secured = [{ bearerAuth: [] }];

const PROVIDERS = ['plaid', 'mx', 'finicity', 'tink', 'truelayer', 'akoya'];
const ACCOUNT_TYPES = ['checking', 'savings', 'credit_card', 'loan', 'investment', 'retirement', 'crypto', 'wallet'];

export const openApiSpec: Json = {
  openapi: '3.0.3',
  info: { title: 'Analytics Banking API', version: '1.0.0' },
  servers: [{ url: '/api' }],
  paths: {
    '/health': {
      get: {
        operationId: 'health',
        summary: 'Health check',
        responses: {
          '200': { description: 'healthy or degraded', ...json(ref('HealthResponse')) },
          '503': { description: 'unhealthy', ...json(ref('HealthResponse')) },
        },
      },
    },
    '/auth/register': {
      post: {
        operationId: 'register',
        summary: 'Create an account',
        requestBody: { required: true, ...json(ref('RegisterRequest')) },
        responses: { '201': { description: 'Created', ...json(ref('User')) }, ...errors('409', '422') },
      },
    },
    '/auth/login': {
      post: {
        operationId: 'login',
        summary: 'Sign in and receive a short-lived JWT',
        requestBody: { required: true, ...json(ref('LoginRequest')) },
        responses: { '200': { description: 'OK', ...json(ref('Session')) }, ...errors('401', '422') },
      },
    },
    '/auth/me': {
      get: {
        operationId: 'currentUser',
        summary: 'Current user',
        security: secured,
        responses: { '200': { description: 'OK', ...json(ref('User')) }, ...errors('401') },
      },
    },
    '/links/token': {
      post: {
        operationId: 'createLinkToken',
        summary: 'Create a provider link token',
        security: secured,
        requestBody: { required: true, ...json(ref('LinkTokenRequest')) },
        responses: { '200': { description: 'OK', ...json(ref('LinkToken')) }, ...errors('401', '422', '502', '503') },
      },
    },
    '/links/exchange': {
      post: {
        operationId: 'exchangeLink',
        summary: 'Exchange a public token and create the institution link',
        security: secured,
        requestBody: { required: true, ...json(ref('ExchangeLinkRequest')) },
        responses: { '201': { description: 'Created', ...json(ref('Institution')) }, ...errors('401', '409', '422', '502', '503') },
      },
    },
    '/institutions': {
      get: {
        operationId: 'listInstitutions',
        summary: 'List linked institutions',
        security: secured,
        responses: {
          '200': { description: 'OK', ...json({ type: 'array', items: ref('Institution') }) },
          ...errors('401'),
        },
      },
    },
    '/institutions/{id}/sync': {
      post: {
        operationId: 'syncInstitution',
        summary: 'Refresh accounts and transactions',
        security: secured,
        parameters: [idParam],
        responses: { '202': { description: 'Accepted', ...json(ref('SyncResponse')) }, ...errors('401', '404', '502') },
      },
    },
    '/institutions/{id}': {
      delete: {
        operationId: 'deleteInstitution',
        summary: 'Unlink an institution and delete its data',
        security: secured,
        parameters: [idParam],
        responses: { '204': { description: 'Deleted' }, ...errors('401', '404') },
      },
    },
    '/accounts': {
      get: {
        operationId: 'listAccounts',
        summary: 'List unified accounts',
        security: secured,
        responses: { '200': { description: 'OK', ...json({ type: 'array', items: ref('Account') }) }, ...errors('401') },
      },
    },
    '/accounts/{id}': {
      get: {
        operationId: 'getAccount',
        summary: 'Get one account',
        security: secured,
        parameters: [idParam],
        responses: { '200': { description: 'OK', ...json(ref('Account')) }, ...errors('401', '404') },
      },
    },
    '/accounts/{id}/transactions': {
      get: {
        operationId: 'listTransactions',
        summary: 'List transactions with filters and cursor paging',
        security: secured,
        parameters: [
          idParam,
          { name: 'cursor', in: 'query', schema: { type: 'string' } },
          { name: 'from', in: 'query', schema: { type: 'string', format: 'date' } },
          { name: 'to', in: 'query', schema: { type: 'string', format: 'date' } },
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 200, default: 50 } },
        ],
        responses: { '200': { description: 'OK', ...json(ref('TransactionPage')) }, ...errors('401', '404', '422') },
      },
    },
    '/analytics/net-worth': {
      get: {
        operationId: 'netWorth',
        summary: 'Net worth, assets, liabilities and trend',
        security: secured,
        responses: { '200': { description: 'OK', ...json(ref('NetWorthSummary')) }, ...errors('401') },
      },
    },
    '/analytics/spending': {
      get: {
        operationId: 'spending',
        summary: 'Spending by category for a month',
        security: secured,
        parameters: [{ name: 'period', in: 'query', schema: { type: 'string', pattern: '^\\d{4}-(0[1-9]|1[0-2])$' } }],
        responses: { '200': { description: 'OK', ...json(ref('SpendingSummary')) }, ...errors('401', '422') },
      },
    },
    '/webhooks/{provider}': {
      post: {
        operationId: 'providerWebhook',
        summary: 'Receive a provider webhook (HMAC-SHA256 signature in x-webhook-signature)',
        parameters: [{ name: 'provider', in: 'path', required: true, schema: { type: 'string', enum: PROVIDERS } }],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object' } } } },
        responses: {
          '200': { description: 'Received', ...json({ type: 'object', properties: { received: { type: 'boolean' } } }) },
          ...errors('400', '401'),
        },
      },
    },
    '/me/data': {
      delete: {
        operationId: 'deleteMyData',
        summary: 'Delete all of the user’s linked data',
        security: secured,
        responses: { '204': { description: 'Deleted' }, ...errors('401') },
      },
    },
  },
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      ErrorResponse: {
        type: 'object',
        required: ['error'],
        properties: {
          error: {
            type: 'object',
            required: ['code', 'message'],
            properties: { code: { type: 'string' }, message: { type: 'string' }, details: {} },
          },
        },
      },
      HealthResponse: {
        type: 'object',
        required: ['status', 'services'],
        properties: {
          status: { type: 'string', enum: ['healthy', 'degraded', 'unhealthy'] },
          services: { type: 'object', additionalProperties: { type: 'boolean' } },
        },
      },
      User: {
        type: 'object',
        required: ['id', 'email', 'displayName'],
        properties: { id: { type: 'string', format: 'uuid' }, email: { type: 'string' }, displayName: { type: 'string' } },
      },
      Session: {
        type: 'object',
        required: ['user', 'token'],
        properties: { user: ref('User'), token: { type: 'string' } },
      },
      RegisterRequest: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email' },
          password: { type: 'string', minLength: 12, maxLength: 128 },
          displayName: { type: 'string', maxLength: 80 },
        },
      },
      LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
        properties: { email: { type: 'string', format: 'email' }, password: { type: 'string' } },
      },
      LinkTokenRequest: {
        type: 'object',
        required: ['provider'],
        properties: { provider: { type: 'string', enum: PROVIDERS }, institutionId: { type: 'string' } },
      },
      LinkToken: {
        type: 'object',
        required: ['linkToken', 'expiresAt'],
        properties: { linkToken: { type: 'string' }, expiresAt: { type: 'string', format: 'date-time' } },
      },
      ExchangeLinkRequest: {
        type: 'object',
        required: ['provider', 'publicToken'],
        properties: { provider: { type: 'string', enum: PROVIDERS }, publicToken: { type: 'string' } },
      },
      SyncResponse: { type: 'object', properties: { status: { type: 'string', enum: ['accepted'] } } },
      Institution: {
        type: 'object',
        required: ['id', 'name', 'provider', 'accountCount', 'lastSyncedAt', 'status'],
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string' },
          provider: { type: 'string', enum: PROVIDERS },
          accountCount: { type: 'integer' },
          lastSyncedAt: { type: 'string', format: 'date-time' },
          status: { type: 'string', enum: ['connected', 'needs_reconnect'] },
        },
      },
      Account: {
        type: 'object',
        required: ['id', 'institutionId', 'institutionName', 'provider', 'name', 'type', 'balance', 'status', 'lastSyncedAt'],
        properties: {
          id: { type: 'string', format: 'uuid' },
          institutionId: { type: 'string', format: 'uuid' },
          institutionName: { type: 'string' },
          provider: { type: 'string', enum: PROVIDERS },
          name: { type: 'string' },
          mask: { type: 'string', nullable: true },
          type: { type: 'string', enum: ACCOUNT_TYPES },
          balance: { type: 'number' },
          availableBalance: { type: 'number', nullable: true },
          routingMask: { type: 'string', nullable: true },
          status: { type: 'string', enum: ['synced', 'needs_reconnect'] },
          lastSyncedAt: { type: 'string', format: 'date-time' },
        },
      },
      Transaction: {
        type: 'object',
        required: ['id', 'accountId', 'date', 'description', 'category', 'amount', 'status'],
        properties: {
          id: { type: 'string', format: 'uuid' },
          accountId: { type: 'string', format: 'uuid' },
          date: { type: 'string', format: 'date' },
          description: { type: 'string' },
          category: { type: 'string' },
          amount: { type: 'number' },
          status: { type: 'string', enum: ['posted', 'pending'] },
        },
      },
      TransactionPage: {
        type: 'object',
        required: ['items', 'nextCursor'],
        properties: { items: { type: 'array', items: ref('Transaction') }, nextCursor: { type: 'string', nullable: true } },
      },
      NetWorthSummary: {
        type: 'object',
        required: ['netWorth', 'assets', 'liabilities', 'changePct', 'breakdown', 'trend'],
        properties: {
          netWorth: { type: 'number' },
          assets: { type: 'number' },
          liabilities: { type: 'number' },
          changePct: { type: 'number' },
          breakdown: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                label: { type: 'string' },
                amount: { type: 'number' },
                sharePct: { type: 'number', nullable: true },
              },
            },
          },
          trend: {
            type: 'array',
            items: { type: 'object', properties: { month: { type: 'string' }, value: { type: 'number' } } },
          },
        },
      },
      SpendingSummary: {
        type: 'object',
        required: ['period', 'total', 'categories'],
        properties: {
          period: { type: 'string' },
          total: { type: 'number' },
          categories: {
            type: 'array',
            items: { type: 'object', properties: { category: { type: 'string' }, amount: { type: 'number' } } },
          },
        },
      },
    },
  },
};
