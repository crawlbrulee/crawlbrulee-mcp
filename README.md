# 🍮 crawlbrulee mcp

[![npm](https://img.shields.io/npm/v/@crawlbrulee/mcp?style=flat-square&label=npm)](https://www.npmjs.com/package/@crawlbrulee/mcp)
[![license](https://img.shields.io/npm/l/@crawlbrulee/mcp?style=flat-square&label=license)](./LICENSE)

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-crawlbrulee-crawlbrulee-mcp-46c8060b/badge.svg)](https://www.tensorblock.co/mcp/servers/github-crawlbrulee-crawlbrulee-mcp-46c8060b)

**EU-native web scraping for AI agents & developers.**

plug crawlbrulee into your agent. the official [mcp](https://modelcontextprotocol.io) server for [crawlbrulee](https://crawlbrulee.com) gives mcp-aware agents — Claude Code, Codex, Cursor, Claude Desktop — native tools to scrape pages, map sites, run background jobs, and check usage. one call turns any url into clean markdown, screenshots, metadata and links.

- **everything runs in the EU.** the fetch, the render, the cache and your result never leave EU servers. the proxy exit is the one hop you choose: pick an EU exit and nothing leaves at all. gdpr-aligned, with a data processing agreement.
- **output made for models.** markdown with ads, popups and cookie banners removed and the links kept, ready for the prompt. full-page screenshots can come back as tiles sized for an image model.
- **the hard parts, handled.** headless Chrome when a page needs it, rotating proxies with country selection, automatic retries, ad and cookie-banner removal, caching, background jobs and signed webhooks.
- **start free.** 750 credits, no credit card.

**get a free api key** → [dashboard.crawlbrulee.com](https://dashboard.crawlbrulee.com)

the server:

- `npx`-runnable — zero install.
- wraps the [`@crawlbrulee/sdk`](https://www.npmjs.com/package/@crawlbrulee/sdk) under the hood; this mcp is just a thin protocol adapter.
- stdio transport for terminal-based agents.
- strict, fully-described tool schemas — agents see what every parameter does without reading docs.

this readme covers the mcp server itself — its tools and how to wire it into a host. for how the api behaves — endpoints, parameters, and error semantics — please see our
[api docs](https://crawlbrulee.com/docs).

---

## install

**1. get a key.** if you don't have a crawlbrulee account,
[sign up](https://dashboard.crawlbrulee.com/auth/register). the free plan needs no credit
card. then, in the dashboard menu, open **tokens** and click **create token**.

**2. put it in your environment.** add it to your shell profile (for example `~/.zshrc`),
then open a new terminal and start your agent from it. don't paste the key into your
agent's chat: anything in the chat stays in its history.

```bash
export CRAWLBRULEE_API_KEY="cwbl_..."
```

**3. add the server, with no key in its config.** in Claude Code:

```bash
claude mcp add crawlbrulee -- npx -y @crawlbrulee/mcp
```

other stdio hosts run the same command: `npx -y @crawlbrulee/mcp`. a few of them (Codex,
Cursor, Windsurf, Gemini CLI, Claude Desktop) need the key or the variable named in their
config file, and VS Code and the Claude Code plugin can ask for the key in a masked prompt.
the file and the entry for each one: [mcp setup in the docs](https://crawlbrulee.com/docs/mcp/local#install).

if a key stops working (`invalid_credentials`), it's expired, revoked or mistyped: create a
new one the same way, replace the old one, and start your agent again.

## configuration

| env var               | required | description                                                                            |
| --------------------- | -------- | -------------------------------------------------------------------------------------- |
| `CRAWLBRULEE_API_KEY` | yes      | api key sent as `Authorization: Bearer …`. see [install](#install) for how to get one. |

the mcp reads the env var on first tool invocation — not at startup — so a
typo in your config surfaces as a clear tool-error message rather than the
server failing to come up. see
[authentication](https://crawlbrulee.com/docs/authentication) for how the api consumes keys.

---

## tools

### `scrape`

fetch a single url and return the requested content (markdown, cleaned
html, raw html, links, images, screenshot, pdf, page metadata).

**input** — only `url` is required; everything else has sane defaults.

```jsonc
{
  "url": "https://example.com",
  "extract": {
    "markdown": true,
    "links": true,
    "screenshot": { "type": "full_page", "device_mode": "desktop" },
  },
  "require_js": false,
  "proxy": "basic",
  "cleanup": { "ads_and_popups": true, "exclude_selectors": ["nav", "footer"] },
  "cache": { "max_age": 3600 },
  "location": { "locale": "en-US", "country": "US" },
  "zero_data_retention": false,
}
```

`zero_data_retention` (boolean, default `false`) keeps the result out of the shared cache; anything stored to deliver it is kept for 24 hours, then deleted. it adds 1 credit and must be enabled for your organization. `scrape_async` takes it too. see [zero data retention](https://crawlbrulee.com/docs/zero-data-retention).

`priority` (`normal` or `high`, default `normal`) matters only when no concurrency slot is free, for example when you run `scrape_async` jobs at your account's maximum concurrency. `normal` then fails at once with `concurrency_limit`. `high` waits up to 30 seconds for a free slot, ahead of your waiting background jobs, so an agent can still get a page during a big batch. same price. if no slot frees up in 30 seconds, it fails as `normal` would. `scrape_async` doesn't take it: a background job waits its turn. see [priority](https://crawlbrulee.com/docs/rate-limits#priority).

**named values with `extract.elements`.** to pull a few values from a page — prices, titles, links — give each one a name and a CSS selector, instead of reading the whole markdown. they come back in `elements` under the same names. `all: true` returns every match as a list, and `fields` reads named values inside each match (`:scope` reads the match itself). markdown and metadata stay on unless you turn them off, as the example does. it costs no extra credits. `scrape_async` takes it too.

```jsonc
{
  "url": "https://shop.example.com/books/",
  "extract": {
    "markdown": false,
    "metadata": false,
    "elements": {
      "heading": "h1",
      "books": {
        "selector": "article.book",
        "all": true,
        "fields": {
          "title": { "selector": "h3 a", "output": "attribute", "attribute": "title" },
          "price": ".price",
        },
      },
    },
  },
}
// → "elements": {
//     "heading": "Books",
//     "books": [{ "title": "The Night Garden", "price": "€18.90" }, ...]
//   }
```

a name with no match is `null` (or `[]` with `all: true`). limits and selector rules: see [targeted extraction](https://crawlbrulee.com/docs/scrape/targeted-extraction).

**your own headers and cookies with `headers` and `cookies`.** send your own HTTP headers and cookies to the site, for example an `Authorization` header or a fixed `User-Agent` that a site has on its allowlist. headers go only to the origin of `url` (or its https version, for an http url) and cookies only to its host, never to another site on a redirect. up to 10 headers and 20 cookies. a request with headers or cookies never reads from or writes to the cache, and costs the same as a normal fresh scrape. `scrape_async` takes them too.

```jsonc
{
  "url": "https://app.example.com/orders",
  "headers": { "Authorization": "Bearer ...", "X-Tenant-Id": "acme" },
  "cookies": [{ "name": "session_id", "value": "a1b2c3" }],
}
```

> [!WARNING]
> header and cookie values pass through your chat with the AI, so the AI host may keep them in its history. use short-lived tokens or a test account, and never a password you can't change.

your own `User-Agent` can lower the success rate, and the response then carries the `custom_user_agent` warning. never put secrets in the `User-Agent`. the limits and which headers can't be set: see [headers and cookies](https://crawlbrulee.com/docs/scrape/custom-headers-and-cookies).

**save the page as a pdf with `extract.pdf`.** you get a real document, with text you can select and links that work. `{}` takes every default: the page on a4 sheets, as it looks on screen. a pdf costs what a screenshot costs, and a pdf and a screenshot in one request are billed once. `scrape_async` takes it too.

```jsonc
{
  "url": "https://example.com/report",
  "extract": {
    "markdown": false,
    "metadata": false,
    "pdf": { "layout": "pages", "paper": "letter", "landscape": false, "media": "print" },
  },
}
// → "pdf": { "url": "https://...", "bytes": 48213 }
```

| option      | values                   | default  | what it does                                                                                                     |
| ----------- | ------------------------ | -------- | ---------------------------------------------------------------------------------------------------------------- |
| `layout`    | `pages` \| `single_page` | `pages`  | `pages` puts the page on sheets of paper. `single_page` makes one page as tall as the web page, up to 15,000 px. |
| `paper`     | `a4` \| `letter`         | `a4`     | paper size. only with `pages`.                                                                                   |
| `landscape` | `true` \| `false`        | `false`  | turn the paper sideways. only with `pages`.                                                                      |
| `media`     | `screen` \| `print`      | `screen` | `print` uses the site's own print style, which on many sites hides menus and images.                             |

the pdf link is a signed link that expires 24 hours after the scrape, like a screenshot link: download the file and keep it, not the link. a cached copy answers only when it has a pdf made with the same settings; `cache.max_age: 0` always makes a new one. in rare cases the pdf can't be made: you still get the rest of the scrape, with the `pdf_unavailable` warning, and the request costs what it costs without the pdf.

**dark-theme screenshots with `color_scheme`.** set `extract.screenshot.color_scheme` to `dark` to ask the site for its dark theme. a site with no dark theme looks the same as with `light`, the default. it costs no extra credits. when the request also asks for `extract.pdf`, the pdf shows the dark theme too; a pdf on its own is made with the light theme.

```jsonc
{
  "url": "https://example.com",
  "extract": { "screenshot": { "type": "viewport", "color_scheme": "dark" } },
}
```

**do things on the page first with `actions`.** close a popup, press "load more", or wait for the part you need, then read the page. the actions run in order: `wait`, `scroll`, `wait_for` (an element), `hover` and `click`, with css selectors. up to 12, and 60 seconds for the whole list. they run after `cleanup`, so the ads, popups and cookie banners it removes are gone first. a click that loads a new page is followed: you get that page, and the rest of the list runs there. a list with an action that does something runs in a browser, is billed as a browser scrape, and never uses the cache. the actions cost no extra credits.

```jsonc
{
  "url": "https://example.com/products",
  "actions": [
    { "type": "click", "selector": "#load-more" },
    { "type": "wait_for", "selector": ".product:nth-child(40)" },
  ],
}
```

the response `actions` says what happened to each one: `ok`, `failed`, `skipped` (it failed, but you marked it `optional`) or `not_run`. a failed action stops the list, and the page still comes back as it was then, with the `actions_incomplete` warning. when you know the next page's url, such as `?page=2`, scrape it directly instead of clicking to it: the page loads once, so it comes back faster, and it can come from the cache. a long list on a slow page can take longer than your app waits for a tool reply: use `scrape_async` for it. if a try fails and is tried again, the actions run again from the start, so don't use them for anything that must happen only once, such as an order. to fill in and send a form (type text into a field, pick an option in a dropdown), call the http api: this server doesn't offer those actions. see [actions](https://crawlbrulee.com/docs/scrape/actions).

**output** — full scrape result. page metadata (title, OG tags, etc.) is returned under `metadata`. extracted `images` are returned as absolute urls — query strings are preserved, and relative `src`s are resolved against the page url. screenshots and pdfs are returned as signed download urls the agent can fetch separately. in rare cases a screenshot can't be captured: when you requested other outputs too, the `screenshot` field is left out while the rest is still returned. a screenshot-only call (every other format off: `markdown: false` and `metadata: false`, and no `cleaned_html`, `raw_html`, `links`, `images` or `elements`) that can't deliver errors instead (`unsupported_screenshot_output`, HTTP 422, when the content type can't be screenshotted) and isn't billed. a pdf-only call works the same way, with `unsupported_pdf_output`. when no capture could be made at all, such a call fails with `internal_server_error` (HTTP 500), also not billed. a `scrape_async` job that asks only for a screenshot, a pdf or both and gets none ends `failed` and isn't billed: `scrape_result` then returns the same `unsupported_screenshot_output` or `unsupported_pdf_output`, or `job_failed` when the capture could not be made. the result also carries `page_status_code` and a top-level `response_meta.usage` block:

```jsonc
{
  "url": "https://example.com",
  "requested_url": "https://example.com",
  "page_status_code": 200, // the site's own HTTP status for the final page
  "markdown": "...",
  "metadata": { "title": "Example Domain" },
  "response_meta": {
    "usage": {
      // total_credit_cost = engine_credit_cost × proxy_multiplier + screenshot_slicing_credit_cost + zero_data_retention_credit_cost
      "total_credit_cost": 1,
      "engine_credit_cost": 1, // http 1, browser 3, screenshot 5, cache 0
      "proxy_multiplier": 1, // basic 1, advanced 5
      "screenshot_slicing_credit_cost": 0, // 1 when the screenshot was split into slices, otherwise 0
      "zero_data_retention_credit_cost": 0, // 1 when zero_data_retention added its credit, otherwise 0
      "engine": "http", // "http" | "browser" | "screenshot" | "cache"
      "proxy": "basic", // resolved tier actually used: "basic" | "advanced" (never "auto")
    },
  },
}
```

**a page the site served is a result, not an error.** `page_status_code` is the HTTP status the site answered with for the final page, after redirects. a 404, 410 or 503 page comes back with its content and its status here, so check `page_status_code` before you trust the content: a 404 means the markdown is the site's "not found" page. 2xx and 4xx pages are billed, except 403, 407, 408, 429, 444 and 451; 5xx pages are never billed. when the site can't be reached at all, the tool returns a `target_unreachable` error instead (see [errors](#errors)).

alongside `response_meta.usage`, the result surfaces any non-fatal `warnings` — stable string codes an agent can switch on. an outsized page is truncated rather than refused, and the code names which part was cut:

| code                      | what it means for the payload                                                                                        |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `screenshot_truncated`    | the page was taller than the scrolling-capture height cap; the screenshot covers the top of the page.                |
| `links_truncated`         | the page had more than 30,000 links; the `links` array is cut at the cap and is incomplete.                          |
| `inline_images_truncated` | the page had more than 10,000 inline images; the `images` array is cut at the cap and is incomplete.                 |
| `raw_html_truncated`      | the page body exceeded 10,000,000 characters; `raw_html` is cut at a tag boundary, never mid-tag.                    |
| `elements_truncated`      | an `elements` value hit a limit; see [targeted extraction](https://crawlbrulee.com/docs/scrape/targeted-extraction). |

more codes are not about size. `screenshot_unavailable` means a screenshot was asked for, but the page came back from the http engine without one; the rest of the result is still there. `pdf_unavailable` means the same for a pdf. `pdf_single_page_overflow` means a `single_page` pdf was taller than 15,000 px, so it goes on over more pages. `custom_user_agent` means the request set its own `User-Agent` header; this can lower the success rate.

and if you requested an extract that doesn't apply to the content type (e.g. `metadata` of a JSON file), the field name comes back in an `unsupported_fields` list — with the rest of the payload still returned.

every input field, its default, and its constraints are documented under the [scrape endpoint](https://crawlbrulee.com/docs/scrape) — with [extraction](https://crawlbrulee.com/docs/scrape/extraction), [screenshots](https://crawlbrulee.com/docs/scrape/screenshots), [proxies & location](https://crawlbrulee.com/docs/proxies), and [caching](https://crawlbrulee.com/docs/scrape/caching) covering the individual blocks.

### `scrape_async`

submit a scrape job to run **asynchronously** and get back a `job_id` immediately, instead of holding the connection open. use this for long-running scrapes (heavy js rendering, full-page screenshots of long pages); for a quick one-shot fetch prefer the synchronous `scrape` tool. then poll `scrape_status` until the job is `done` and fetch the page with `scrape_result`.

if your account already has as many jobs waiting to start as it may hold, the call fails with `queue_full` (HTTP 429): nothing was created or billed. wait for some jobs to start, then submit again.

takes the same input as `scrape`, except `priority`, plus an optional per-job completion `webhook`:

```jsonc
{
  "url": "https://example.com",
  "extract": { "markdown": true },
  "webhook": {
    // Endpoint that receives one signed `scrape.complete` POST when the job
    // finishes. http/https (HTTPS required in production), max 2048 chars.
    "url": "https://hooks.example.com/cwbl",
    // Opaque correlation object echoed back verbatim in the delivery's
    // `data.metadata`. Serializes to at most 2048 bytes.
    "metadata": { "ref": "order-42" },
  },
}
```

**output** — `{ "job_id": "..." }`.

when a `webhook` is attached, we deliver a single signed `scrape.complete` POST to your endpoint once the job reaches a terminal state, with your `metadata` echoed under `data.metadata` and the job's usage under `data.response_meta.usage` — so you can react to completion (and track cost) without polling. verify the `X-Cwbl-Signature` header with the sdk's `verifyWebhookSignature` (configure the signing secret in the dashboard under account → webhooks).

the job lifecycle is documented under [async scrape](https://crawlbrulee.com/docs/scrape/async); the delivery contract and payload shape under [webhooks](https://crawlbrulee.com/docs/scrape/webhooks), with the signature scheme in [webhook verification](https://crawlbrulee.com/docs/webhook-verification).

### `scrape_status`

look up the current lifecycle status of an async job: `pending`, `running`, `done`, or `failed`. when it failed, `error` says why and `error_msg` says what to do, in words:

| `error`                | meaning                                                                                                       |
| ---------------------- | ------------------------------------------------------------------------------------------------------------- |
| `queue_timeout`        | the job waited too long to start, so it was not run. not billed. submit it again when fewer jobs are waiting. |
| `insufficient_credits` | your account didn't have enough credits left when the job was about to start, so it was not run. not billed.  |
| `scrape_failed`        | any other failure.                                                                                            |

more values may come later: treat one you don't know as `scrape_failed`. once the job is `done` the response also carries a `response_meta.usage` block (`total_credit_cost` and its parts, billed `engine`, resolved `proxy` tier). a cache hit is represented by `engine: "cache"`. a job whose page the site served ends `done` even when that page is a 404 — read `page_status_code` in the result. a job that asked only for a screenshot, a pdf or both and got none ends `failed`, not billed; `scrape_result` names the reason. poll until `done`, then call `scrape_result`.

```jsonc
{ "job_id": "..." }
```

### `scrape_result`

fetch the extracted content of a completed async job — the same result shape as the synchronous `scrape` tool (including `page_status_code`, `metadata`, `elements` and `response_meta.usage`). errors if the job is still `pending`/`running`, so check `scrape_status` first. a `failed` job returns `job_failed` (its text ends with `Failure type: <error>`, the same value as `error` in `scrape_status`), or `unsupported_screenshot_output` / `unsupported_pdf_output` for a capture-only job on a content type that can't be captured.

```jsonc
{ "job_id": "..." }
```

### `map`

build (or fetch a cached) link map of a website from its sitemaps, plus the links on its home page. use this to enumerate a site before scraping selected pages. every link is `{ url, type, lastmod }`: `type` is `page`, `sitemap` or `sitemap_index` (a sitemap file that lists other sitemap files), and `lastmod` is the entry's date from the sitemap, in UTC, or `null` when the sitemap gives none. a link found on the home page is a `page` with `lastmod: null`. a `sitemap_index` is a file the map found to be an index. `sitemap` is a file that lists pages, or one the map did not open (past `depth`, or it could not be read). read either kind with `sitemap_url` in another call.

a plain map (`{ "url": "https://example.com" }`) returns pages. it reads the site's top sitemap files and two levels of nested ones, and adds the links on the home page.

| field            | values                          | default  | what it does                                                                                                                                                                                                      |
| ---------------- | ------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sitemap_url`    | a full http or https address    | none     | start from this sitemap file. it must be on the same site as `url`, or on a host the site's robots.txt names, such as a CDN. left out: start from the site's own top sitemap files.                               |
| `depth`          | `0` to `3`                      | `3`      | how many levels of nested sitemaps to follow (see below).                                                                                                                                                         |
| `entries`        | `pages` \| `sitemaps` \| `all`  | `pages`  | what to return: page addresses, sitemap files (`sitemap` or `sitemap_index`), or both.                                                                                                                            |
| `modified_since` | a date, or ISO 8601 with a zone | none     | only entries whose `lastmod` is at or after it (see below).                                                                                                                                                       |
| `max_results`    | `1` to `100000`                 | `5000`   | the most entries the map finds, counting only the kind in `entries`. a discovery budget, not a trim at the end (see below).                                                                                       |
| `limit`          | `1` to `10000`                  | `5000`   | links per page of the answer. it only pages the answer.                                                                                                                                                           |
| `sitemap_only`   | `true` \| `false`               | `false`  | use the sitemaps only: leave out the links found on the home page.                                                                                                                                                |
| `priority`       | `normal` \| `high`              | `normal` | what to do when every concurrency slot of your plan is in use: `normal` fails at once with `concurrency_limit`, `high` waits up to 30 seconds for a free slot, ahead of your waiting background jobs. same price. |

`max_results` stops discovery as soon as that many entries of the asked kind are found, so a smaller value is a faster, lighter map. a map stopped that way returns exactly that many links with `response_capped: false`. the signal that the site has more is `truncation.discovery_cap_reason`.

returned urls are normalized the same way `scrape` normalizes its returned `url`, so map-then-scrape stays on one host. results are ordered with the most useful links first. the site root is listed only when a sitemap lists it.

the response's `response_meta` carries `pagination`, `truncation`, and a `usage` block (`total_credit_cost` = `engine_credit_cost` × `proxy_multiplier` + `zero_data_retention_credit_cost`, billed `engine`, resolved `proxy` tier). map has no screenshot slicing and no `page_status_code`, since it reads many files, not one page. a map that found nothing because the site answered only with statuses we don't bill (a `5xx`, for example), or not at all, is empty and free.

```jsonc
{
  "url": "https://example.com",
  "sitemap_only": false,
  "types": { "internal": true, "external": false, "internal_subdomains": true },
  "max_results": 5000,
  "page": 1,
  "limit": 1000,
  "zero_data_retention": false,
}
```

`zero_data_retention` works as it does on `scrape` (see [zero data retention](https://crawlbrulee.com/docs/zero-data-retention)).

```jsonc
{
  "truncation": {
    "storage_capped": false,
    "response_capped": false,
    "total_before_max_results": 5000,
    "total_detected_before_storage_cap": 5000,
    "discovery_capped": true, // discovery stopped before reading every sitemap file
    "sitemaps_skipped": 3, // files skipped or only partly read
    "unread_sitemaps": [], // sitemap files this call did not read whole
    "discovery_cap_reason": "max_results", // retry with a higher max_results
  },
}
```

`discovery_cap_reason` is one of these, or `null` when nothing stopped discovery:

- `max_results`: your own `max_results` was reached. ask again with a higher one to get more.
- `depth`: there are sitemap files past the `depth` you asked for. they are in `unread_sitemaps`. this is the answer to the depth you chose, not a fault. read each one with `sitemap_url`, or ask with a higher `depth`.
- `unread_files`: a sitemap file could not be read whole this time. when its download broke off, the links received before the break are returned, and the file is in `unread_sitemaps`. often temporary, so asking again later can return more.
- `time`, `file_budget`, `file_size`: the site is big or slow, and a retry will not help. with `file_size`, a file of pages that turns out too large while it is read gives the links in its first part. a file that says up front that it is over the size limit, or any other file that turns out too large (such as a sitemap index), gives nothing and is in `unread_sitemaps`.

#### map a very large site in several calls

a very large or deep site is mapped in several calls. first ask with `depth: 1` and `entries: "sitemaps"`: one call lists the site's top sitemap files and every file they list. a listed file shows as `sitemap` until a map reads it, even when it is an index. then read each link of type `sitemap`, plus each `sitemap_index` link that is also in `truncation.unread_sitemaps` (an index this map read only in part), with `sitemap_url`, one file per call: the files of an index read whole are already in your list. or ask with a higher `depth`. the full walk-through is in [map a very large or deep site in several calls](https://crawlbrulee.com/docs/map/sitemaps#map-a-very-large-or-deep-site-in-several-calls).

```jsonc
// 1. list the site's top sitemap files and every file they list
{ "url": "https://example.com", "depth": 1, "entries": "sitemaps" }
// 2. read one of them: a `sitemap` link, or a `sitemap_index` link that is also in unread_sitemaps
{ "url": "https://example.com", "sitemap_url": "https://example.com/sitemap-products-1.xml.gz" }
```

`modified_since` leaves out every entry with no `lastmod`, and a map with it is always fresh, so `cache.max_age` does nothing. every sitemap file is read whatever its own date, and each entry is judged by its own `lastmod`. with `entries: "sitemaps"` a file is returned by its own date, not by the dates of the pages in it, so ask with `entries: "pages"` to find the pages that changed. see [find what changed since a date](https://crawlbrulee.com/docs/map/sitemaps#find-what-changed-since-a-date).

if the site answers `429` on the file in `sitemap_url`, on its robots.txt or on one of its top sitemap files, the tool returns `too_many_requests` (not billed): wait and try again.

#### old names

`max_urls` is the old name of `max_results`, and `total_before_max_urls` of `total_before_max_results`. both still work and mean the same. the api drops them on 2027-02-01. this tool still takes `max_urls` and sends it as `max_results`; when you give both, only `max_results` is used.

see the [map endpoint](https://crawlbrulee.com/docs/map) for discovery rules and pagination semantics.

### `usage`

returns the current billing-cycle snapshot: total / used / available credits, used quota percent, max concurrency, and cycle reset timestamp. takes no arguments. what a call costs, and how credits are counted, is documented under [credits & pricing](https://crawlbrulee.com/docs/credits-and-pricing).

### `whoami`

returns the organization name, token name, and truncated token preview for the configured api key. useful for confirming which account is in use before credit-consuming operations.

---

## errors

every tool returns an mcp error result (`isError: true`) when the api call fails. the error text follows a stable format:

```
[<code>] <message> (HTTP <status>)
```

a few codes add a short next step after that, e.g. `target_unreachable`, `zero_data_retention_not_enabled` and `queue_full`. `job_failed` adds the failure type (`Failure type: queue_timeout`) and `queue_full` the limit (`Limit: 1500 waiting jobs`). branch on the code in brackets, not on the rest of the text.

agents can branch on the code in brackets. the set comes from the sdk's `ApiErrorName` union plus two synthetic codes added by this mcp (`missing_api_key`, `internal_error`):

| code                              | meaning                                                                                                                                                                          |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `missing_api_key`                 | `CRAWLBRULEE_API_KEY` is not set in the mcp host's env. the message says how to get a key.                                                                                       |
| `invalid_credentials`             | the api rejected the key: expired, revoked or mistyped. the message says how to get a new one.                                                                                   |
| `service_unavailable`             | temporary backend failure (HTTP 503). your key is fine — retry with backoff.                                                                                                     |
| `too_many_requests`               | rate limit hit — back off and retry.                                                                                                                                             |
| `usage_allocation_error`          | plan credit / concurrency cap exceeded. show `usage` to user.                                                                                                                    |
| `validation_error`                | input failed server validation.                                                                                                                                                  |
| `invalid_url`                     | target url was rejected before fetching.                                                                                                                                         |
| `blocked_url`                     | target url is on the blocklist.                                                                                                                                                  |
| `antibot_blocked`                 | origin's anti-bot defenses blocked the fetch.                                                                                                                                    |
| `too_many_redirects`              | origin redirected the fetch in a loop (HTTP 422). the target's doing — don't retry blindly.                                                                                      |
| `page_too_large`                  | the page's html was too large to process (HTTP 422). terminal — never retry it.                                                                                                  |
| `target_unreachable`              | we could not reach the site at all (HTTP 502). not billed. retry later or check the url.                                                                                         |
| `zero_data_retention_not_enabled` | `zero_data_retention` is not enabled for your organization (HTTP 403). not billed.                                                                                               |
| `scrape_error`                    | the scrape could not be completed. a page the site served, even a 404, is never this error.                                                                                      |
| `unsupported_screenshot_output`   | screenshot-only request on a content type that can't be screenshotted (HTTP 422). not billed.                                                                                    |
| `unsupported_pdf_output`          | pdf-only request on a content type that can't be made into a pdf (HTTP 422). not billed.                                                                                         |
| `job_failed`                      | the async job ended `failed`, so it has no result (`scrape_result`, HTTP 400).                                                                                                   |
| `queue_full`                      | `scrape_async` only: your account already has as many jobs waiting to start as it may hold (HTTP 429). nothing was created or billed. wait for some to start, then submit again. |
| `not_found`                       | async job ID unknown, or submitted more than 24 hours ago (`scrape_status` / `scrape_result`).                                                                                   |
| `request_timeout`                 | network / read timeout. safe to retry.                                                                                                                                           |
| `client_closed_request`           | caller cancelled before completion.                                                                                                                                              |
| `internal_server_error`           | unhandled server-side failure.                                                                                                                                                   |
| `crawlbrulee_error`               | sdk error without a typed name.                                                                                                                                                  |
| `internal_error`                  | bug in this mcp — please open an issue.                                                                                                                                          |

the api docs carry the canonical [error reference](https://crawlbrulee.com/docs/errors) — every error name, what causes it, and how to recover.

---

## development

```bash
pnpm install
pnpm typecheck   # tsc --noEmit
pnpm lint        # eslint
pnpm test        # vitest run
pnpm build       # tsup → dist/index.js with shebang
pnpm verify      # all of the above
```

run the built mcp locally:

```bash
CRAWLBRULEE_API_KEY=cwbl_... node ./dist/index.js
```

it will block waiting for an mcp client on stdio. combine with the [MCP Inspector](https://github.com/modelcontextprotocol/inspector) for interactive debugging.

## docs

this readme covers the mcp server itself — installing it, wiring it into a host, and the tools it exposes. for how the api behaves — endpoints, parameters, and error semantics — the [api docs](https://crawlbrulee.com/docs) are canonical. the [mcp guide](https://crawlbrulee.com/docs/mcp) covers host setup in more depth.

## part of the crawlbrulee toolkit

one api, many ways to call it:

- **[js/ts sdk](https://github.com/crawlbrulee/crawlbrulee-js)** — `@crawlbrulee/sdk` (the sdk this mcp wraps)
- **[python sdk](https://github.com/crawlbrulee/crawlbrulee-py)** — `crawlbrulee` on pypi
- **[cli](https://github.com/crawlbrulee/crawlbrulee-cli)** — `npx crawlbrulee`
- **[mcp server](https://github.com/crawlbrulee/crawlbrulee-mcp)** — `@crawlbrulee/mcp` (this one)
- **[agent skills](https://github.com/crawlbrulee/crawlbrulee-skills)** — for skills-aware coding agents

docs: [crawlbrulee.com/docs](https://crawlbrulee.com/docs) · dashboard: [dashboard.crawlbrulee.com](https://dashboard.crawlbrulee.com)

## license

[Apache-2.0](./LICENSE)
