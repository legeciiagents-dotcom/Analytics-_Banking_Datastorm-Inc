import { z } from 'zod';
import { CONSENT_PURPOSE, CONSENT_PURPOSES, CONSENT_SCOPES } from '../types/consent';
import { PROVIDER_IDS } from '../types/entities';

const isoDate = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, 'Expected YYYY-MM-DD');

export const providerSchema = z.enum(PROVIDER_IDS);

/** Path param `{id}` for institutions and accounts. */
export const uuidParamSchema = z.object({ id: z.string().uuid('id must be a UUID') });

export const webhookParamSchema = z.object({ provider: providerSchema });

export const linkTokenRequestSchema = z.object({
  provider: providerSchema,
  institutionId: z.string().min(1).max(128).optional(),
});

export const exchangeLinkRequestSchema = z.object({
  provider: providerSchema,
  publicToken: z.string().min(1).max(4096),
});

export const transactionQuerySchema = z.object({
  cursor: z.string().min(1).max(256).optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
  category: z.string().min(1).max(100).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export const spendingQuerySchema = z.object({
  period: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Expected YYYY-MM')
    .optional(),
});

export const registerRequestSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(12, 'Password must be at least 12 characters').max(128),
  displayName: z.string().trim().min(1).max(80).optional(),
});

export const loginRequestSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(128),
});

export const grantConsentRequestSchema = z.object({
  purpose: z.enum(CONSENT_PURPOSES).default(CONSENT_PURPOSE),
  disclosureVersion: z.string().min(1).max(64),
  scopes: z.array(z.enum(CONSENT_SCOPES)).min(1).max(CONSENT_SCOPES.length),
  providers: z.array(providerSchema).max(PROVIDER_IDS.length).optional(),
  accepted: z.literal(true, { errorMap: () => ({ message: 'Consent must be explicitly accepted' }) }),
});

export type GrantConsentRequest = z.infer<typeof grantConsentRequestSchema>;
export type UuidParams = z.infer<typeof uuidParamSchema>;
export type WebhookParams = z.infer<typeof webhookParamSchema>;
export type LinkTokenRequest = z.infer<typeof linkTokenRequestSchema>;
export type ExchangeLinkRequest = z.infer<typeof exchangeLinkRequestSchema>;
export type TransactionQuery = z.infer<typeof transactionQuerySchema>;
export type SpendingQuery = z.infer<typeof spendingQuerySchema>;
export type RegisterRequest = z.infer<typeof registerRequestSchema>;
export type LoginRequest = z.infer<typeof loginRequestSchema>;
