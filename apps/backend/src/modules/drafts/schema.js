import { z } from 'zod';

/** POST /drafts/:id/upsert — create or replace a draft under a client-chosen id. */
export const draftUpsertParamsSchema = z.object({ id: z.string().uuid() });

export const draftUpsertBodySchema = z.object({
  kind: z.string().trim().min(1).max(40),
  title: z.string().trim().max(200).nullable().optional(),
  data: z.record(z.string(), z.unknown()).nullable().optional(),
});
