import type { HttpRequest } from '@azure/functions';
import type { ZodType, ZodTypeDef } from 'zod';
import { ValidationError } from '../errors/errorTypes';

type Schema<T> = ZodType<T, ZodTypeDef, unknown>;

export async function parseBody<T>(request: HttpRequest, schema: Schema<T>): Promise<T> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new ValidationError('Request body must be valid JSON');
  }
  return schema.parse(body);
}

export function parseParams<T>(request: HttpRequest, schema: Schema<T>): T {
  return schema.parse(request.params);
}

export function parseQuery<T>(request: HttpRequest, schema: Schema<T>): T {
  return schema.parse(Object.fromEntries(request.query.entries()));
}
