import type { AsyncScrapeRequest } from '@crawlbrulee/sdk'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'

import type { CrawlbruleeClientFactory } from '../client.js'
import { runTool } from '../errors.js'
import { Schema_ApiScrapeAsyncRequest } from '../schemas/ApiScrapeAsyncRequest.js'
import { Schema_ApiScrapeAsyncResponse } from '../schemas/ApiScrapeAsyncResponse.js'
import { HEADERS_AND_COOKIES_TOOL_TEXT } from '../schemas/ScrapeCustomHeadersSchemas.js'
import type { ApiScrapeAsyncRequest, ApiScrapeAsyncResponse } from '../schemas/index.js'

const DESCRIPTION = [
  'Submit a scrape job to run ASYNCHRONOUSLY and return a `job_id` immediately,',
  'instead of holding the connection open. Use this for long-running scrapes',
  '(heavy JS rendering, full-page screenshots of long pages) — for a quick one-shot',
  'fetch prefer the synchronous `scrape` tool, which blocks and returns the page directly.',
  'Poll the job with `scrape_status` and fetch the page with `scrape_result` once done.',
  'A `queue_full` error means the account already has as many jobs waiting to start as it can',
  'hold: nothing was started or billed; wait for some jobs to start, then submit again.',
  'Takes `extract.elements` like `scrape` (named values by CSS selector, no extra credits); the',
  'result carries them in `elements`. Rules: https://crawlbrulee.com/docs/scrape/targeted-extraction.',
  'Takes `extract.pdf` (save the page as a PDF) and `extract.screenshot.color_scheme` like `scrape`.',
  'Takes `actions` like `scrape` (wait, scroll, wait_for, hover, click); the result reports each',
  'one in `actions`. A long action list on a slow page is a good fit for this tool.',
  'Optionally attach a per-job completion `webhook`: we deliver a single',
  'signed `scrape.complete` POST to your endpoint when the job finishes (HTTPS required',
  'in production), and echoes your opaque `webhook.metadata` back in the delivery',
  '(under `data.metadata`, alongside `data.page_status_code` (on success) and `data.response_meta.usage`).',
  'Set `zero_data_retention: true` to keep the result out of the shared cache; anything stored to deliver it is kept for 24 hours, then deleted. It adds 1 credit and must be enabled for the organization (else a `zero_data_retention_not_enabled` error, not billed). See https://crawlbrulee.com/docs/zero-data-retention.',
  HEADERS_AND_COOKIES_TOOL_TEXT,
  'It takes every field of `scrape` except `priority`: a background job waits its turn.',
].join(' ')

export function registerScrapeAsyncTool(
  server: McpServer,
  getClient: CrawlbruleeClientFactory
): void {
  server.registerTool(
    'scrape_async',
    {
      title: 'Scrape a URL asynchronously',
      description: DESCRIPTION,
      inputSchema: Schema_ApiScrapeAsyncRequest.shape,
      outputSchema: Schema_ApiScrapeAsyncResponse,
    },
    (args: ApiScrapeAsyncRequest) =>
      runTool(
        async () =>
          (await getClient().scrapeAsync(args as AsyncScrapeRequest)) as ApiScrapeAsyncResponse
      )
  )
}
