import type { HttpHandler, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { handleError } from '../errors/errorHandler';
import { authenticateRequest } from '../middleware/authenticate';
import { logRequest } from '../middleware/requestLogger';
import { getServices, type ServiceRegistry } from '../services/registry';

export interface PublicContext {
  request: HttpRequest;
  context: InvocationContext;
  /** Resolved lazily so a startup failure can still be reported by the handler that wants to. */
  readonly services: ServiceRegistry;
}

export interface AuthedContext extends PublicContext {
  userId: string;
}

async function run(
  request: HttpRequest,
  work: () => Promise<HttpResponseInit>,
): Promise<HttpResponseInit> {
  const started = Date.now();
  let response: HttpResponseInit;
  try {
    response = await work();
  } catch (error) {
    response = handleError(error);
  }
  logRequest(request, response, Date.now() - started);
  return response;
}

function baseContext(request: HttpRequest, context: InvocationContext): PublicContext {
  return {
    request,
    context,
    get services() {
      return getServices();
    },
  };
}

/** Handler without authentication (health, auth, webhooks, OpenAPI). */
export function publicHandler(fn: (ctx: PublicContext) => Promise<HttpResponseInit>): HttpHandler {
  return (request, context) => run(request, () => fn(baseContext(request, context)));
}

/** Handler that requires a valid bearer token; `userId` is a validated UUID. */
export function authedHandler(fn: (ctx: AuthedContext) => Promise<HttpResponseInit>): HttpHandler {
  return (request, context) =>
    run(request, async () => {
      const base = baseContext(request, context);
      const userId = await authenticateRequest(request, base.services.auth);
      return fn({ request, context, userId, get services() { return base.services; } });
    });
}
