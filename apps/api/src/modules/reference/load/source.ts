import { setTimeout as sleep } from "node:timers/promises";

import type { z } from "zod";

const USER_AGENT = "reference-catalog-loader/1.0";
const TIMEOUT_MS = 60_000;
const MAX_RETRIES = 3;
const FIRST_RETRY_DELAY_MS = 1_000;
const TOO_MANY_REQUESTS = 429;
const SERVER_ERROR = 500;

export type ImportedItem = { sourceId: string; name: string; namePt?: string | undefined; category: string };
export type ImportedServer = { sourceId: string; name: string };
export type ImportedCatalog = { items: ImportedItem[]; servers: ImportedServer[] };

export type SourceClient = { getJson<T>(url: string, schema: z.ZodType<T>): Promise<T> };
export type SourceAdapter = (client: SourceClient) => Promise<ImportedCatalog>;

type ClientOptions = { fetch?: typeof fetch; wait?: (delayMs: number) => Promise<unknown> };

export function createSourceClient({ fetch = globalThis.fetch, wait = sleep }: ClientOptions = {}): SourceClient {
  return {
    async getJson(url, schema) {
      const parsed = schema.safeParse(parseJson(url, await getText(url)));

      if (!parsed.success) {
        throw new Error(`Unexpected response from ${url}: ${describe(parsed.error.issues)}`);
      }

      return parsed.data;
    },
  };

  async function getText(url: string, attempt = 0): Promise<string> {
    const result = await request(url);

    if ("body" in result) {
      return result.body;
    }

    if (!result.retryable || attempt === MAX_RETRIES) {
      throw new Error(`Could not read ${url}: ${result.problem}`);
    }

    await wait(FIRST_RETRY_DELAY_MS * 2 ** attempt);

    return getText(url, attempt + 1);
  }

  async function request(url: string): Promise<{ body: string } | { problem: string; retryable: boolean }> {
    try {
      const response = await fetch(url, {
        headers: { "User-Agent": USER_AGENT },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });

      if (response.ok) {
        return { body: await response.text() };
      }

      return {
        problem: `HTTP ${response.status}`,
        retryable: response.status === TOO_MANY_REQUESTS || response.status >= SERVER_ERROR,
      };
    } catch (error) {
      return { problem: error instanceof Error ? error.message : String(error), retryable: true };
    }
  }
}

function parseJson(url: string, body: string): unknown {
  try {
    return JSON.parse(body);
  } catch (cause) {
    throw new Error(`Unexpected response from ${url}: not JSON`, { cause });
  }
}

function describe(issues: z.core.$ZodIssue[]): string {
  const [first] = issues;

  return first ? `${first.path.join(".")} ${first.message}` : "unknown shape";
}
