// Mirrors the crawlbrulee api's own schema. Update it by hand when the api changes.
//
// Response shapes for the async scrape lifecycle: submit (job_id), status, and
// the per-job id input used by the status/result tools.

import { z } from 'zod'
import { openEnum } from './openEnum.js'
import { Schema_ApiResponseMeta } from './ApiScrapeResponse.js'

export const ASYNC_JOB_STATUS_VALUES = ['pending', 'running', 'done', 'failed'] as const

export const Schema_AsyncJobId = z.object({
  job_id: z.string().describe('Job identifier returned by the `scrape_async` tool'),
})

export type AsyncJobId = z.infer<typeof Schema_AsyncJobId>

export const Schema_ApiScrapeAsyncResponse = z.looseObject({
  job_id: z
    .string()
    .describe('Job identifier — pass it to the `scrape_status` / `scrape_result` tools'),
})

export type ApiScrapeAsyncResponse = z.infer<typeof Schema_ApiScrapeAsyncResponse>

// The status response is uniformly snake_case (job_id, created_at), matching
// the rest of the crawlbrulee wire format. We mirror it 1:1 — no case mapping.
export const Schema_ApiScrapeStatusResponse = z.looseObject({
  job_id: z.string().describe('The job identifier'),
  status: openEnum(ASYNC_JOB_STATUS_VALUES).describe(
    'Current state of the job (pending, running, done, failed)'
  ),
  created_at: z.string().describe('ISO-8601 UTC timestamp when the job was created'),
  error: z
    .string()
    .optional()
    .describe(
      'Why the job failed, present only when it ended `failed`: `queue_timeout` (it waited too long to start and was not run; not billed), `insufficient_credits` (the account did not have enough credits left when the job was about to start; not billed) or `scrape_failed` (any other failure). Treat a value you do not know as `scrape_failed`. A job whose page the site served, even a 404 page, ends `done`, not `failed`: read `page_status_code` in the `scrape_result`.'
    ),
  error_msg: z
    .string()
    .optional()
    .describe(
      'What went wrong and what you can do, in words; present only when the job ended `failed`.'
    ),
  response_meta: Schema_ApiResponseMeta.optional().describe(
    'Usage accounting for the finished job. Present only once the job is `done`; ' +
      '`response_meta.usage` reports what the job cost (total_credit_cost and its parts), the billed engine and the resolved proxy tier.'
  ),
})

export type ApiScrapeStatusResponse = z.infer<typeof Schema_ApiScrapeStatusResponse>
