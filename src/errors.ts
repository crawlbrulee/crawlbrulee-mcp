import { ENV_API_KEY, isCrawlbruleeError } from '@crawlbrulee/sdk'
import type { CrawlbruleeError } from '@crawlbrulee/sdk'

/**
 * Tool-result envelopes. The index signatures match the MCP SDK's
 * `CallToolResult` shape so they can be returned directly from a
 * registered tool handler.
 */
export interface ToolErrorResult {
  isError: true
  content: Array<{ type: 'text'; text: string }>
  [key: string]: unknown
}

export interface ToolSuccessResult<T> {
  content: Array<{ type: 'text'; text: string }>
  structuredContent: T
  [key: string]: unknown
}

/**
 * Build a tool success envelope from an SDK result. The JSON-stringified
 * body is what non-structured-aware hosts display; `structuredContent`
 * carries the typed payload for hosts that respect the output schema.
 */
export function toToolSuccess<T>(result: T): ToolSuccessResult<T> {
  return {
    content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
    structuredContent: result,
  }
}

/**
 * Run an SDK call and wrap the outcome in the appropriate MCP envelope.
 * All four tool handlers share this shape — keeps them down to a one-line
 * forward to the SDK.
 */
export async function runTool<T>(
  fn: () => Promise<T>
): Promise<ToolSuccessResult<T> | ToolErrorResult> {
  try {
    return toToolSuccess(await fn())
  } catch (err) {
    return toToolError(err)
  }
}

// An agent reads these the moment a key is missing or rejected, so they say who acts: the
// user gets the key and adds it outside the chat. A key pasted into the chat stays in its
// history.
const CREATE_KEY_STEPS =
  `In the crawlbrulee dashboard (https://dashboard.crawlbrulee.com), they open "tokens" in the menu ` +
  `and click "create token".`
const USER_ADDS_KEY =
  `They put the key in place themselves, usually as ${ENV_API_KEY} in their shell profile, ` +
  `then restart the host. Don't ask them to paste the key into the chat.`

const MISSING_API_KEY_REMEDIATION =
  `${ENV_API_KEY} is not set on the MCP host. The user needs an API key. If they have no ` +
  `crawlbrulee account, they sign up at https://dashboard.crawlbrulee.com/auth/register ` +
  `(the free plan needs no credit card). ${CREATE_KEY_STEPS} ${USER_ADDS_KEY}`

/**
 * Map any thrown value into the MCP tool-error envelope. SDK errors carry
 * stable `errorName` codes and HTTP `status`; both go into the surfaced
 * message so the calling agent can branch on them (e.g. back off and retry on
 * `too_many_requests` or `service_unavailable` — a transient backend failure,
 * not a bad key — and prompt the user on `invalid_credentials`). A few codes get
 * a short next step appended (see ERROR_HINTS).
 *
 * One special case: the SDK throws a generic `CrawlbruleeError` (status 0,
 * errorName null) when `CRAWLBRULEE_API_KEY` is missing. We rewrite that
 * to a clearer `missing_api_key` code with setup guidance.
 */
export function toToolError(err: unknown): ToolErrorResult {
  if (isCrawlbruleeError(err)) {
    if (isMissingApiKeyError(err)) {
      return textErrorResult(`[missing_api_key] ${MISSING_API_KEY_REMEDIATION}`)
    }
    return crawlbruleeErrorResult(err)
  }
  const message = err instanceof Error ? err.message : String(err)
  return textErrorResult(`[internal_error] ${message}`)
}

function isMissingApiKeyError(err: CrawlbruleeError): boolean {
  return err.status === 0 && err.errorName === null && err.message.includes(ENV_API_KEY)
}

/**
 * A next step for codes whose api message alone does not tell an agent what to
 * do. Added after the stable `[code] message (HTTP status)` prefix, so anything
 * that branches on the code keeps working.
 *
 * `target_unreachable` arrives as a plain `CrawlbruleeError` (the SDK has no class
 * for it yet), so it is matched by name.
 */
const ERROR_HINTS: Readonly<Record<string, string>> = {
  invalid_credentials:
    `The API key is expired, revoked or mistyped, so the user needs a new one. ${CREATE_KEY_STEPS} ` +
    `They replace the old key themselves (in their shell profile or this server's config), then restart the host. ` +
    `Don't ask them to paste the key into the chat. If the config names an environment ` +
    `variable instead of the key, the variable may not be set where the host started.`,
  zero_data_retention_not_enabled:
    'Zero data retention is not enabled for this organization. Send the request again without `zero_data_retention`, or ask us to turn it on (sales@crawlbrulee.com). Not billed.',
  target_unreachable:
    'We could not reach the site: it did not answer, took too long, or its certificate was not valid. ' +
    'Retry later or check the URL. Not billed. ' +
    'This is not the same as a page that says "not found": a page the site served comes back as a result, with its status in page_status_code.',
  queue_full:
    'Your account already has as many async jobs waiting to start as it may hold. Nothing was created or billed. ' +
    'Wait for some of them to start (check them with scrape_status), then submit again: retrying at once will not help.',
}

/**
 * The one value from an error's `details` that an agent needs and the message may not say:
 * a failed job's failure type, or the limit behind `queue_full`. Read loosely, because the
 * sdk's `details` types don't list these shapes yet.
 */
function detailsPart(code: string, err: CrawlbruleeError): string {
  const details = (err.response?.details ?? err.details) as Record<string, unknown> | undefined
  if (code === 'job_failed' && typeof details?.error === 'string') {
    return ` Failure type: ${details.error}.`
  }
  if (code === 'queue_full' && typeof details?.max_waiting_jobs === 'number') {
    return ` Limit: ${details.max_waiting_jobs} waiting jobs.`
  }
  return ''
}

/**
 * The api's own error name. The sdk reports every HTTP 429 as `too_many_requests`, but a
 * 429 `queue_full` needs a different reaction (wait for jobs to start, not a short backoff),
 * so the name in the error body wins when there is one.
 */
function errorCode(err: CrawlbruleeError): string {
  const bodyName: unknown = err.response?.name
  // Use the body's name only when this server knows what to say about it. A name it doesn't
  // know yet keeps the sdk's code (for a 429, `too_many_requests`), so the agent still gets
  // the back-off hint.
  if (typeof bodyName === 'string' && ERROR_HINTS[bodyName] !== undefined) {
    return bodyName
  }
  return err.errorName ?? 'crawlbrulee_error'
}

function crawlbruleeErrorResult(err: CrawlbruleeError): ToolErrorResult {
  const code = errorCode(err)
  const httpPart = err.status > 0 ? ` (HTTP ${err.status})` : ''
  const hint = ERROR_HINTS[code]
  const hintPart = hint ? ` ${hint}` : ''
  return textErrorResult(`[${code}] ${err.message}${httpPart}${detailsPart(code, err)}${hintPart}`)
}

function textErrorResult(text: string): ToolErrorResult {
  return { isError: true, content: [{ type: 'text', text }] }
}
