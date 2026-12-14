import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { beforeEach, describe, expect, it } from 'vitest'

import { Schema_ApiMapRequest } from '../src/schemas/ApiMapRequest.js'
import { Schema_ApiScrapeAsyncRequest } from '../src/schemas/ApiScrapeAsyncRequest.js'
import { Schema_ApiScrapeRequest } from '../src/schemas/ApiScrapeRequest.js'
import { buildServer } from '../src/server.js'
import { makeMockedClient, type MockedCrawlbrulee } from './helpers/mockClient.js'

// `priority` is on `scrape` and `map` only: `high` waits for a free slot instead of
// failing at once. `scrape_async` does not take it.

interface Harness {
  client: Client
  mock: MockedCrawlbrulee
}

async function setup(): Promise<Harness> {
  const mock = makeMockedClient()
  const server = buildServer(() => mock.client)
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
  await server.connect(serverTransport)
  const client = new Client({ name: 'test', version: '0.0.0' })
  await client.connect(clientTransport)
  return { client, mock }
}

const scrapeResponse = () => ({
  url: 'https://example.com',
  requested_url: 'https://example.com',
  page_status_code: 200,
  markdown: '# Example',
  response_meta: {
    usage: {
      total_credit_cost: 1,
      engine_credit_cost: 1,
      proxy_multiplier: 1,
      screenshot_slicing_credit_cost: 0,
      zero_data_retention_credit_cost: 0,
      engine: 'http',
      proxy: 'basic',
    },
  },
})

const mapResponse = () => ({
  links: [{ url: 'https://example.com/', type: 'page', lastmod: null }],
  response_meta: {
    usage: {
      total_credit_cost: 1,
      engine_credit_cost: 1,
      proxy_multiplier: 1,
      zero_data_retention_credit_cost: 0,
      engine: 'http',
      proxy: 'basic',
    },
    pagination: { page: 1, limit: 5000, total: 1, total_pages: 1, has_more: false },
    truncation: {
      storage_capped: false,
      response_capped: false,
      total_before_max_results: 1,
      total_before_max_urls: 1,
      total_detected_before_storage_cap: 1,
      discovery_capped: false,
      sitemaps_skipped: 0,
      unread_sitemaps: [],
      discovery_cap_reason: null,
    },
  },
})

describe('priority schemas', () => {
  it('scrape and map take normal and high, and leave it out by default', () => {
    for (const schema of [Schema_ApiScrapeRequest, Schema_ApiMapRequest]) {
      expect(schema.parse({ url: 'https://example.com', priority: 'high' }).priority).toBe('high')
      expect(schema.parse({ url: 'https://example.com', priority: 'normal' }).priority).toBe(
        'normal'
      )
      expect(schema.parse({ url: 'https://example.com' }).priority).toBeUndefined()
      expect(schema.safeParse({ url: 'https://example.com', priority: 'urgent' }).success).toBe(
        false
      )
    }
  })

  it('scrape_async has no priority field', () => {
    expect(Object.keys(Schema_ApiScrapeAsyncRequest.shape)).not.toContain('priority')
    expect(
      Schema_ApiScrapeAsyncRequest.safeParse({ url: 'https://example.com', priority: 'high' })
        .success
    ).toBe(false)
  })
})

describe('priority on the tools', () => {
  let h: Harness

  beforeEach(async () => {
    h = await setup()
  })

  it('lists priority on scrape and map, not on scrape_async', async () => {
    const { tools } = await h.client.listTools()
    const props = (name: string) =>
      Object.keys(
        (tools.find(t => t.name === name)?.inputSchema.properties ?? {}) as Record<string, unknown>
      )
    expect(props('scrape')).toContain('priority')
    expect(props('map')).toContain('priority')
    expect(props('scrape_async')).not.toContain('priority')
    for (const name of ['scrape', 'map']) {
      expect(tools.find(t => t.name === name)?.description).toContain('priority: "high"')
    }
  })

  it('scrape sends priority high to the sdk', async () => {
    h.mock.scrape.mockResolvedValueOnce(scrapeResponse())
    const res = await h.client.callTool({
      name: 'scrape',
      arguments: { url: 'https://example.com', priority: 'high' },
    })
    expect(res.isError).toBeFalsy()
    expect(h.mock.scrape.mock.calls[0]?.[0]).toMatchObject({ priority: 'high' })
  })

  it('map sends priority high to the sdk', async () => {
    h.mock.map.mockResolvedValueOnce(mapResponse())
    const res = await h.client.callTool({
      name: 'map',
      arguments: { url: 'https://example.com', priority: 'high' },
    })
    expect(res.isError).toBeFalsy()
    expect(h.mock.map.mock.calls[0]?.[0]).toMatchObject({ priority: 'high' })
  })

  it('sends no priority when the agent leaves it out', async () => {
    h.mock.scrape.mockResolvedValueOnce(scrapeResponse())
    await h.client.callTool({ name: 'scrape', arguments: { url: 'https://example.com' } })
    expect(h.mock.scrape.mock.calls[0]?.[0]).not.toHaveProperty('priority')
  })

  it('refuses an unknown priority value', async () => {
    const res = await h.client.callTool({
      name: 'scrape',
      arguments: { url: 'https://example.com', priority: 'urgent' },
    })
    expect(res.isError).toBe(true)
    expect(h.mock.scrape).not.toHaveBeenCalled()
  })
})

describe('scrape_status, why a job failed', () => {
  let h: Harness

  beforeEach(async () => {
    h = await setup()
  })

  it('returns error and error_msg for a failed job', async () => {
    const body = {
      job_id: 'job_1',
      status: 'failed',
      created_at: '2026-12-14T10:00:00.000Z',
      error: 'insufficient_credits',
      error_msg: 'Your account did not have enough credits left when the job was about to start.',
    }
    h.mock.getScrapeStatus.mockResolvedValueOnce(body)
    const res = await h.client.callTool({ name: 'scrape_status', arguments: { job_id: 'job_1' } })
    expect(res.isError).toBeFalsy()
    expect(res.structuredContent).toMatchObject({ error: 'insufficient_credits' })
    expect(res.structuredContent).toHaveProperty('error_msg')
  })

  it('tells agents what the failure types mean', async () => {
    const { tools } = await h.client.listTools()
    const status = tools.find(t => t.name === 'scrape_status')?.description ?? ''
    for (const word of ['queue_timeout', 'insufficient_credits', 'scrape_failed', 'error_msg']) {
      expect(status).toContain(word)
    }
    expect(tools.find(t => t.name === 'scrape_async')?.description).toContain('queue_full')
  })
})
