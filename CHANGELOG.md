# changelog

all notable changes to `@crawlbrulee/mcp` are documented here.

this project follows [Semantic Versioning](https://semver.org). while on `0.x`, minor versions may include breaking changes.

## unreleased

## 2.1.0 (2026-12-14)

### added

- **`priority` on `scrape` and `map`.** `normal` (the default) or `high`. when no concurrency slot is free, for example when you run `scrape_async` jobs at your account's maximum concurrency, `normal` fails at once with `concurrency_limit` and `high` waits up to 30 seconds for a free slot, ahead of your waiting background jobs. same price. if no slot frees up in 30 seconds, it fails as `normal` would. the tool sends the field only when you set it. `scrape_async` doesn't take it.
- **why a job failed.** `scrape_status` describes `error` as the failure type, `queue_timeout`, `insufficient_credits` or `scrape_failed`, and carries the new `error_msg`, what went wrong and what to do. treat a type you don't know as `scrape_failed`.
- **`job_failed` names the failure type** at the end of its text (`Failure type: queue_timeout`).
- **`queue_full` on `scrape_async`.** the account already has as many jobs waiting to start as it may hold. nothing was created or billed. the error text adds the limit and says to wait for jobs to start, then submit again.

### changed

- **for code that shows `error` to a person:** `error` on `scrape_status` is now a short type such as `scrape_failed`, and the sentence is in `error_msg`. show `error_msg`, branch on `error`.

## 2.0.0 (2026-11-25)

### added

- **`actions` on `scrape` and `scrape_async`.** do things on the page before it is read: `wait`, `scroll` (by pixels, to an edge or to an element, with an optional duration), `wait_for` (an element), `hover` and `click`, with css selectors. up to 12 actions, and 60 seconds for the whole list. they run after `cleanup`. a click that loads a new page is followed, and the rest of the list runs there. mark an action `optional` to go on past it when it fails. the input schema checks the shapes, the count and the 60 seconds; the api checks the css selectors. to fill in and send a form (type text into a field, pick an option in a dropdown), call the http api: this server doesn't offer those actions.
- the output schemas carry the `actions` report, one `{ type, status }` per action, with the status `ok`, `failed`, `skipped` or `not_run`, and name the `actions_incomplete` warning. the tool descriptions and the readme say when to scrape a page's url directly instead of clicking to it, and to use `scrape_async` for a long list on a slow page.

### removed

- **breaking: `extract.screenshot.actions_before` is gone.** send the waits and scrolls in `actions` instead: `{ "type": "wait", "ms": 1000 }` and `{ "type": "scroll", "pixels": 800 }` work as before, and the list now shapes every output, not only the screenshot. a call that still sends `actions_before` is refused by the input schema. `actions_after` (screenshot slices) stays.

## 1.6.0 (2026-11-20)

### changed

- depends on `@crawlbrulee/sdk` 1.6.0.
- **`proxy` and `require_js` descriptions.** `auto`, the default, starts with the lightest way to get the page and steps up on its own when a site needs more: a stronger proxy, a real browser, or both. `require_js` goes straight to a browser; without it, a page that needs one still gets one. text only, no change to the tools' inputs.
- **`map`: every sitemap file is read whatever its own date, and a new link type.** with `modified_since`, a sitemap file is no longer skipped because of its own `lastmod`: each entry returned is judged by its own `lastmod`. ask with `entries: "pages"` to find the pages that changed. a sitemap file that a map found to be a sitemap index now comes back as type `sitemap_index`. to map a large site in several calls, start with `depth: 1` and `entries: "sitemaps"`, then read each `sitemap` link, plus each `sitemap_index` link that is also in `unread_sitemaps`.
- **a page with status 444 is not billed.** the `scrape` and `scrape_result` descriptions, the `page_status_code` description in the output schema and the readme add 444 to the page statuses we don't bill. text only.

## 1.5.0 (2026-11-18)

### added

- **save a page as a pdf with `extract.pdf` on `scrape` and `scrape_async`.** `{}` takes every default. options: `layout` (`pages` or `single_page`), `paper` (`a4` or `letter`) and `landscape`, both only with `pages`, and `media` (`screen` or `print`). the result carries a top-level `pdf` with a signed `url` that expires 24 hours after the scrape, and its size in `bytes`. a pdf costs what a screenshot costs, and a pdf and a screenshot in one request are billed once. the input schema refuses `paper` or `landscape` with `single_page`.
- the output schemas and the `scrape` description name two new warnings: `pdf_unavailable` (the pdf could not be made; the rest of the scrape is there) and `pdf_single_page_overflow` (a `single_page` pdf was taller than 15,000 px and goes on over more pages). the readme lists the new `unsupported_pdf_output` error (HTTP 422, not billed): a pdf-only request on a content type that can't be made into a pdf.
- **dark-theme screenshots with `extract.screenshot.color_scheme`.** `dark` asks the site for its dark theme; `light` is the default. a site without a dark theme looks the same. no extra credits. when the request also asks for a pdf, the pdf shows the dark theme too.
- **`map` takes the new map fields.** `sitemap_url` starts from one sitemap file on the same site, or on a host the site's robots.txt names, such as a CDN. `depth` (`0` to `3`, default `3`) says how many levels of nested sitemaps to follow, `entries` (`pages`, the default, `sitemaps` or `all`) what to return, and `modified_since` keeps only entries changed at or after a date and time. so a very large site can be mapped in several calls: list its sitemap files with `depth: 0` and `entries: "sitemaps"`, then read each one with `sitemap_url`.
- **`max_results` sets how many entries the map finds** (default 5000, max 100000). it counts only the kind asked for in `entries`.
- every map link in the output schema has `type` (`page` or `sitemap`) and `lastmod` (a date and time in UTC, or `null`). `response_meta.truncation` has `total_before_max_results` and `unread_sitemaps`: the sitemap files a call knew about but did not read whole, to read in a next call (except a file that says it is over the size limit: no call reads that one). these are optional in the schema, so a response from an older api version still validates. `discovery_cap_reason` lists `max_results` as a reason.
- the `map` description says how to map a large site in several calls, why `entries: "pages"` on a sitemap index returns no pages, how `modified_since` works with the cache, and that a `429` from the site on one of its top sitemap files returns `too_many_requests`, not billed.
- the `scrape_status` and `scrape_result` descriptions say that an async job that asked only for a screenshot, a pdf or both and got none ends `failed` and is not billed. `scrape_result` then returns `job_failed`, or `unsupported_screenshot_output` / `unsupported_pdf_output` when the content type can't be captured. the readme's error table lists `job_failed`.

### changed

- **`scrape` and `scrape_async` return markdown by default.** with no `extract`, or with `extract` flags left out, the tools now ask for `markdown` + `metadata`, not `cleaned_html` + `metadata`. set `cleaned_html: true` to get cleaned html too, and `markdown: false` to turn markdown off.
- the `scrape` description and the readme's `elements` example say to send `markdown: false` and `metadata: false` to get only the values.
- **`max_urls` is deprecated.** use `max_results`, which means the same. the tool still takes `max_urls` and sends it as `max_results`; when both are given, only `max_results` is used. `total_before_max_urls` and the `max_urls` reason are now `total_before_max_results` and `max_results`; the old field is optional in the output schema, since the api stops sending it on 2027-02-01. the tool no longer fills in `max_urls: 5000` itself: a call sends only the map fields you give, and the api applies its defaults.
- the readme says what a screenshot-only call is: every other format off, `markdown` and `metadata` included, and no `elements`.

## 1.4.0 (2026-11-06)

### added

- **`headers` and `cookies` on `scrape` and `scrape_async`.** send your own HTTP headers and cookies to the site, for example an `Authorization` header or a fixed `User-Agent` that a site has on its allowlist. headers go only to the origin of `url` (or its https version, for an http url), cookies only to its host. up to 10 headers and 20 cookies. a request with headers or cookies never reads from or writes to the cache. the input schema checks the cookie shape and count; the api checks the rest and names the header or cookie in a 400. see [headers and cookies](https://crawlbrulee.com/docs/scrape/custom-headers-and-cookies).
- the field and tool descriptions warn that header and cookie values pass through the chat with the AI, so the AI host may keep them in its history: use short-lived tokens or a test account, and never a password you can't change.
- the `scrape` description and output schema name the new `custom_user_agent` warning: the request set its own `User-Agent` header, which can lower the success rate.
- the `extract.elements` and `fields` descriptions say that the selector `:scope` reads the match itself, for example the matched element's own `href`.

### changed

- **docs only.** the readme example uses a made-up shop (`shop.example.com`), instead of a scraping sandbox run by another company.
- depends on `@crawlbrulee/sdk` 1.4.0.

## 1.3.3 (2026-10-26)

### changed

- dependency updates with security fixes.
- requires `@modelcontextprotocol/sdk` `^1.32.1` (was `^1.29.0`).
- the tools, their inputs and their outputs stay the same. the newer `@modelcontextprotocol/sdk` brings two small changes:
  - when a tool call has bad arguments, the error names each problem in one plain line, like `Invalid input: expected string, received number at url`. before, it was a json list.
  - a tool that takes no arguments, like `usage` or `whoami`, now also works when the client leaves out `arguments`.
- the `missing_api_key` message says how the user gets a key (sign up if they have no account, no credit card needed, then **tokens** → **create token** in the dashboard), and that they put it in place themselves, never through the chat.
- `invalid_credentials` errors now end with a short next step: the key is expired, revoked or mistyped, the user creates a new one and replaces it themselves, never through the chat.
- the readme shows one setup: the key in an environment variable, and the server added with no key in its config. the setup for each client is in the docs: https://crawlbrulee.com/docs/mcp.

## 1.3.2 (2026-10-19)

### changed

- no changes to the server or its tools. the repository now has a `glama.json` file, so the maintainers can manage the server's listing on [Glama](https://glama.ai/mcp/servers/crawlbrulee/crawlbrulee-mcp).

## 1.3.1 (2026-10-09)

### changed

- the readme and the `cleaned_html` description in the scrape tool's input schema say what cleanup removes: scripts, styles, ads, popups and cookie banners. the menu and the footer stay unless you exclude them with css selectors. before, they said the menu and the footer were removed too.
- needs Node.js 22 or later (was 20), the same as `@crawlbrulee/sdk`. Node.js 20 is past its end of life.

## 1.3.0 (2026-10-09)

### added

- **`extract.elements` on `scrape` and `scrape_async`.** name the values you want and give each a CSS selector — prices, titles, links — instead of reading the whole page. they come back in a new `elements` field on the `scrape` and `scrape_result` output, under the same names. `all: true` returns every match as a list, and `fields` reads named values inside each match (up to 3 levels). it costs no extra credits. the new `elements_truncated` warning means a value hit a limit. see [elements](https://crawlbrulee.com/docs/scrape/elements).

### changed

- the `scrape` description and output schema now name the `screenshot_unavailable` warning: a screenshot was asked for, but the page came back from the http engine without one. `metadata_truncated` is retired and no longer sent (metadata has no size limit of its own now), so the 2,000,000-character head limit is gone from the descriptions. the readme names `screenshot_unavailable` and drops `metadata_truncated`.
- requires `@crawlbrulee/sdk` `^1.3.0`.

## 1.2.1 (2026-10-07)

### changed

- the `scrape`, `scrape_status` and `scrape_result` descriptions and the screenshot output schema say that screenshot links are signed and expire 24 hours after the scrape (for an async scrape, 24 hours after it was submitted), and that an async job answers for 24 hours after submit, then returns `not_found`.
- requires `@crawlbrulee/sdk` `^1.2.1`.

## 1.2.0 (2026-10-05)

### added

- **zero data retention.** `zero_data_retention` on `scrape`, `scrape_async` and `map`, `zero_data_retention_credit_cost` in `response_meta.usage`, and a clear tool error for `zero_data_retention_not_enabled` (HTTP 403). it keeps the result out of the shared cache and must be enabled for your organization. see [zero data retention](https://crawlbrulee.com/docs/zero-data-retention).
- the totals in the tool descriptions and output schemas now include it: `total_credit_cost = engine_credit_cost × proxy_multiplier + screenshot_slicing_credit_cost + zero_data_retention_credit_cost` for `scrape`, and the same without slicing for `map`.

### removed

- the deprecated `credits` and `screenshot_slices` in `response_meta.usage` are gone from the output schemas, tool descriptions and docs. use `total_credit_cost` and `screenshot_slicing_credit_cost`. the schemas are loose, so a response that still carries the old names is accepted.

### changed

- requires `@crawlbrulee/sdk` `^1.2.0`.

## 1.1.0 (2026-09-30)

### added

- **`page_status_code` in the `scrape` and `scrape_result` output.** it is the HTTP status the site
  answered with for the final page, after redirects. a page the site served is now a normal result,
  whatever its status: a 404 or 503 page comes back with its content, not as a tool error. the tool
  descriptions tell the agent to check `page_status_code` before it trusts the content, so a "page
  not found" text is not taken for the real page. 2xx and 4xx pages are billed, except 403, 407,
  408, 429 and 451; 5xx pages are never billed.
- **the price parts in `response_meta.usage`.** `scrape`, `scrape_result` and `scrape_status` now
  describe `total_credit_cost`, `engine_credit_cost`, `proxy_multiplier` and
  `screenshot_slicing_credit_cost`, where
  `total_credit_cost = engine_credit_cost × proxy_multiplier + screenshot_slicing_credit_cost`. `map` gets the same fields minus slicing.
- **a clear message for `target_unreachable`** (HTTP 502): the site could not be reached at all. the
  tool error keeps its `[target_unreachable] <message> (HTTP 502)` start and adds what to do next:
  retry later or check the url. it is not billed.

### deprecated

- **`credits` and `screenshot_slices` in `response_meta.usage`.** use `total_credit_cost` and
  `screenshot_slicing_credit_cost`, which always have the same values. the old fields are still
  sent and still in the output schema, marked deprecated and optional, so this version keeps
  working once the api stops sending them. they will be removed in a future version.

### changed

- needs `@crawlbrulee/sdk` 1.1.0 or later, which types the new fields.
- all new fields are optional in the output schema, so the server keeps working with api versions
  that don't send them yet. tool input is unchanged.
- the `map` description explains that an empty map is free when the site answered only with
  errors, or not at all.

## 1.0.3 (2026-09-25)

### fixed

- **tool results keep working when the api adds a field.** the output schemas now allow fields and
  enum values this version doesn't know yet, so a host that checks tool results against the schema
  accepts them instead of refusing the whole result. a result that is missing a required field is
  still refused, and tool input is unchanged: unknown input keys are still rejected.

## 1.0.2 (2026-09-22)

### changed

- **listed in the official mcp registry** as `io.github.crawlbrulee/mcp`. the package carries the
  `mcpName` field the registry checks. no code or tool changes.

## 1.0.1 (2026-09-21)

### changed

- **readme and package description rewritten.** they now lead with what crawlbrulee is: EU-native web
  scraping for AI agents & developers. new npm keywords. no code or tool changes.

## 1.0.0 (2026-09-21)

### changed

- **first stable release.** no code or tool changes since 0.13.1. from here on, breaking changes
  only come in a new major version.
- **license changed from `AGPL-3.0-only` to `Apache-2.0`.** no code or api changes.
- **readme: the beta status note is gone.** the server is stable.
- **now built on `@crawlbrulee/sdk` `^1.0.0`**, the first Apache-2.0 sdk release, so the whole install
  is Apache-2.0.

## 0.13.1 (2026-09-20)

### fixed

- **a `map` call no longer fails when discovery reports `unread_files`.** the api added
  `unread_files` to `truncation.discovery_cap_reason`, but this server's response schema only
  accepted the five older reasons, so such a map came back as an output validation error instead
  of the map. the schema now accepts `unread_files` and the map is returned.

### changed

- the `map` tool description and the `discovery_cap_reason` field description now explain
  `unread_files`: a sitemap file the site publishes could not be read at all this time, which is
  often temporary — so asking again later can return more. `time`, `file_budget`, `depth` and
  `file_size` still mean a retry will not help, and `max_urls` is still the only limit you can
  raise from the request.

## 0.13.0 (2026-09-17)

### changed

- **the `http` engine replaces `text`.** the `scrape`, `scrape_status`, `scrape_result`, and `map`
  responses now report `engine: "http"` when the plain fetch engine delivered the result (no
  JavaScript ran). they used to report `"text"`. the response schemas accept `http`,
  `browser`, `screenshot`, and `cache` (map: `http` and `cache`). the credit base is unchanged.
  pair this release with the api that reports `http`: older servers return `text`, which this
  version's response schema rejects, and older releases of this server reject `http`.

## 0.12.0 (2026-09-13)

### changed

- **`map` defaults are smaller: `max_urls` is now `5000` (was `100000`) and `limit` is now `5000`
  (was `10000`).** the maximums are unchanged (`100000` / `10000`). `max_urls` is a discovery
  budget, not a trim at the end — discovery stops as soon as that many urls are found, so a
  smaller value is a faster, cheaper crawl.
- **`map` response `truncation` gained three fields**: `discovery_capped` (discovery stopped
  before reading every sitemap file), `sitemaps_skipped` (files skipped or only partly read), and
  `discovery_cap_reason` (`max_urls`, `time`, `file_budget`, `depth`, `file_size`, or `null`).
  a map stopped by your own `max_urls` returns exactly that many links with
  `response_capped: false`, so `discovery_cap_reason` is the signal that the site has more —
  only `max_urls` is worth a retry.
- the `map` tool description now states the defaults, the url form of the returned links (the same
  normalization `scrape` applies to its returned `url`), and the result ordering.
- documents the api's new `too_many_redirects` error code (HTTP 422: the origin redirected
  the fetch in a loop). surfaced like every other api error code; no tool schema changed.
- documents the api's new `page_too_large` error code (HTTP 422: the page's html was too large
  to process). it is terminal — the same url fails the same way, so never retry it. surfaced
  like every other api error code; no tool schema changed.

## 0.10.0 (2026-09-02)

### changed

- map usage now reports only `credits`, `engine`, and `proxy`; scrape and async usage retain
  `screenshot_slices`. the map schema accepts only `text` or `cache` as its billing engine.

## 0.9.0 (2026-08-30)

### changed

- **the `response_meta.usage` output now reports `engine` and `screenshot_slices` instead of
  `cache_hit`.** `engine` is the billed engine (`text`, `browser`, `screenshot`, or `cache`),
  and `screenshot_slices` is the nonnegative slice add-on count. a cache hit is represented by
  `engine: "cache"`.
- **requires `@crawlbrulee/sdk` `^0.12.0`**, which carries the engine-aware usage contract.

## 0.8.1 (2026-08-17)

### fixed

- **the MCP initialize handshake reports the current package version again.** the published
  0.8.0 package still announced itself as 0.7.0. a version-lockstep test now guards the
  package metadata and handshake version.

### changed

- **`@crawlbrulee/sdk` moved to `^0.11.1`**, carrying the improved advanced proxy tier
  documentation. no MCP tool input, output, or behavior changed.

## 0.8.0 (2026-08-14)

### changed

- **`device_scale_factor` max lowered `4` → `3`** in the scrape tool's input schema,
  matching the api (the backend now rejects `dsf > 3` with a `400` — raster memory
  scales with dsf² and `4` cost 16× the dsf-1 pixels for no machine-reading gain).
  `device_scale_factor: 4` now fails local validation inside the MCP server instead
  of reaching the api.
- **the `warnings` output description now names every code an agent can see** —
  `screenshot_truncated`, `links_truncated`, `inline_images_truncated`,
  `raw_html_truncated`, `metadata_truncated` — instead of `screenshot_truncated` alone.
  the description ships to the model as part of the `scrape` / `scrape_result` output
  schema, so an agent can now tell truncated output from complete output without a doc
  lookup. no schema shape change: `warnings` is still an optional array of strings.
- **the `extract` argument descriptions carry the per-page caps**: 30,000 links,
  10,000 inline images, 10,000,000 characters of body html, 2,000,000 characters of head
  html. past a cap the output is truncated (never silently) and the matching
  `*_truncated` warning is returned. the `scrape` tool description says the same, so the
  limits are visible before the call as well as after it.
- **the `warnings` description now covers the `*_unavailable` codes** —
  `links_unavailable`, `inline_images_unavailable`, `metadata_unavailable` — which say that
  section's extraction failed and the field came back omitted or empty while the rest of
  the scrape succeeded. this matters more for an agent than for a human caller: an empty
  `links` array reads as "this page has no links" and gets reported as a finding, so both
  the tool description and the output schema now say explicitly that an empty field
  carrying one of these codes is unread, not absent, and the call should be retried.
- **the `warnings` description no longer claims cache hits omit warnings.** they are stored
  with the result now, so `scrape_result` fetches and cache hits carry the same codes,
  filtered to the fields the request asked for.
- **`@crawlbrulee/sdk` moved to `^0.11.0`** (from `^0.10.0`), picking up
  `ServiceUnavailableError` and the `ScrapeWarningCode` union. a `^` range on a `0.x`
  dependency pins the minor, so this had to move by hand for the server to run against
  the sdk release that carries the codes described above.

### docs

- the readme's warnings section enumerates all five codes and what each one means for the
  payload, and the error table gains `service_unavailable` — a temporary backend failure
  (HTTP 503) that says nothing about your key, so retry it with backoff rather than
  rotating credentials. the error-mapping guidance in the code now names
  `too_many_requests` (the real rate-limit code) and `service_unavailable` as the
  retryable pair.
- the readme status line reports the current version again (it still said `v0.7.0`).

## 0.7.1 (2026-08-03)

### changed

- **requires `@crawlbrulee/sdk` `^0.10.0`**, which drops `overage_hard_cap` from
  `UsageAllocationReason`. the api now reports every credit-exhaustion refusal as
  `credit_limit`. no tool output or input schema changes — this server never surfaced the
  reason code directly, so the bump is here to keep the sdk floor current rather than to
  change behaviour.

## 0.7.0 (2026-07-28)

### added

- **`requested_url` in the `scrape` / `scrape_result` output schemas** — the url you requested,
  echoed verbatim, before any redirects. the `url` field description now spells out what it always
  was: the url actually scraped, after any redirects, in normalized form (the
  fragment removed) — the base that links, images, and internal labels are computed against.

### changed

- **requires `@crawlbrulee/sdk` `^0.9.0`**.
- corrected the cache-billing descriptions: credits are `0` on a fully cached result; only parts
  still computed fresh (e.g. a newly produced screenshot-slice variant) are charged.
- corrected the `links` descriptions: `href` is the link as written on the page resolved to an
  absolute url, verbatim otherwise (query string, fragment, and duplicates preserved); `internal`
  treats www and the bare domain as equivalent, other subdomains as external.
- documented what happens when a screenshot can't be captured: if other outputs were requested the
  `screenshot` field is left out and the rest is returned, but a screenshot-only call errors with
  `unsupported_screenshot_output` (HTTP 422) when the content type can't be screenshotted — and
  isn't billed. the readme error table now carries the new code.

### fixed

- the server again reports its real package version over MCP (0.6.0 had drifted and reported
  itself as 0.5.0).

## 0.6.0 (2026-07-27)

### removed

- **the `cache.ignore_query_params` argument is gone** from `scrape` and `scrape_async`, because the
  api no longer accepts it and rejects requests carrying it. `cache.max_age` is now the only cache
  control.

### changed

- the `url` argument description now explains that known tracking parameters are stripped before
  the page is fetched, so they reach neither the target site nor the cache key, while every other
  query parameter is kept verbatim. the `map` url description states that mapping always targets
  the site root. both help an agent pick urls that actually hit the cache.

## 0.5.1 (2026-07-19)

### changed

- internal: the server is now built with tsdown (previously tsup) on TypeScript 6. no changes to the
  tools, their schemas, or runtime behaviour.

## 0.5.0 (2026-07-15)

### changed

- **requires `@crawlbrulee/sdk` `^0.7.0`**.
- **the `proxy` argument on `scrape`, `scrape_async`, and `map` now accepts exactly the supported
  tiers** — `basic`, `advanced`, `auto` (default). any value outside these was already rejected by
  the api, so no working call changes.

### fixed

- the server now reports its real package version over MCP (it had drifted behind the release).

## 0.4.0 (2026-07-14)

tracks a wave of server-side behavior changes. no tools were removed or renamed.

### changed

- **requires `@crawlbrulee/sdk` `^0.6.0`** (built against the updated response contract).
- **default proxy tier is now `auto`** (was `basic`) when `proxy` is omitted on `scrape`,
  `scrape_async`, and `map`. allowed values are unchanged (`basic`, `advanced`, `auto`);
  `auto` starts on the basic tier and escalates to advanced on failure. the resolved tier is
  still reported back in `response_meta.usage.proxy`.
- **custom screenshot viewport is bounded**: `width`/`height` are integers in `16–10000`, and
  `device_scale_factor` is in `1–4` (fractional allowed, defaults to `1`).
- **async job status is uniformly snake_case** (`job_id`, `created_at`), matching the live wire
  contract; the old camelCase status schema was dropping those fields.

### notes

- **screenshots.** in the rare case a screenshot can't be captured, the `screenshot` field is
  left out and the rest of the requested outputs are still returned (the response schema keeps
  it optional).
- **extracted `images`** are now returned as absolute urls: relative `src`s resolve against the
  full page url and query strings are preserved. no schema change.

## 0.3.0 (2026-07-03)

### added

- **`response_meta.usage` in tool outputs** — credits charged, the resolved proxy tier, and
  whether the result was served from cache.
- the async scrape tools: `scrape_async`, `scrape_status`, `scrape_result`.
