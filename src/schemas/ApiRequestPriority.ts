// Mirrors the crawlbrulee api's own schema. Update it by hand when the api changes.
//
// `priority` on the synchronous `scrape` and `map` calls. Not on `scrape_async`: the api
// refuses it there, since a background job waits its turn on its own.

import { z } from 'zod'

/** How long a `high` call waits for a free concurrency slot before it fails. */
export const HIGH_PRIORITY_MAX_WAIT_SECONDS = 30

export const API_REQUEST_PRIORITIES = ['normal', 'high'] as const

const PRIORITY_WAIT_TEXT =
  'if every concurrency slot of your plan is in use, the call waits up to ' +
  `${HIGH_PRIORITY_MAX_WAIT_SECONDS} seconds for one to free up, ahead of your waiting ` +
  'background jobs, instead of failing at once with `concurrency_limit`. Same price. If no ' +
  `slot frees up in ${HIGH_PRIORITY_MAX_WAIT_SECONDS} seconds it fails as \`normal\` would.`

/**
 * Optional, with no default here: the api treats a missing `priority` as `normal`, so the
 * tools send the field only when the agent sets it.
 */
function prioritySchema(what: string) {
  return z
    .enum(API_REQUEST_PRIORITIES)
    .optional()
    .describe(
      '`normal` (the default) or `high`. Use `high` when your account may be busy with ' +
        `background jobs (\`scrape_async\` jobs) and you need this ${what} now: ` +
        PRIORITY_WAIT_TEXT
    )
}

export const Schema_ApiScrapePriority = prioritySchema('page')
export const Schema_ApiMapPriority = prioritySchema('map')

/** One line for the `scrape` and `map` tool descriptions. */
export const PRIORITY_TOOL_TEXT =
  'Set `priority: "high"` when background jobs may fill every concurrency slot of your plan ' +
  `and you need this result now: the call waits up to ${HIGH_PRIORITY_MAX_WAIT_SECONDS} ` +
  'seconds for a free slot, ahead of those jobs, instead of failing at once with ' +
  '`concurrency_limit`. Same price.'
