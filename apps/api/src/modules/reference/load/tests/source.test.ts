import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { createSourceClient } from "../source.js";

const URL = "https://source.test/items";
const itemsSchema = z.array(z.object({ id: z.number() }));

function clientOf(...answers: (Response | Error)[]) {
  const wait = vi.fn(async () => undefined);
  const fetch = vi.fn<typeof globalThis.fetch>(async () => {
    const answer = answers.length > 1 ? answers.shift() : answers[0];

    if (answer instanceof Response) {
      return answer.clone();
    }

    throw answer;
  });

  return { client: createSourceClient({ fetch, wait }), fetch, wait };
}

describe("source client", () => {
  it("retries a failing source with increasing waits and then answers", async () => {
    const { client, wait } = clientOf(
      new Error("socket hang up"),
      new Response("", { status: 503 }),
      new Response("", { status: 429 }),
      Response.json([{ id: 1, examine: "dropped" }]),
    );

    expect(await client.getJson(URL, itemsSchema)).toEqual([{ id: 1 }]);
    expect(wait.mock.calls).toEqual([[1_000], [2_000], [4_000]]);
  });

  it("gives up after 3 retries", async () => {
    const { client, fetch } = clientOf(new Response("", { status: 500 }));

    await expect(client.getJson(URL, itemsSchema)).rejects.toThrow("HTTP 500");
    expect(fetch).toHaveBeenCalledTimes(4);
  });

  it("does not retry a refused request", async () => {
    const { client, fetch } = clientOf(new Response("", { status: 404 }));

    await expect(client.getJson(URL, itemsSchema)).rejects.toThrow("HTTP 404");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["not JSON", "<html>"],
    ["another shape", '{"items":[]}'],
  ])("rejects a body that is %s", async (_case, body) => {
    const { client } = clientOf(new Response(body));

    await expect(client.getJson(URL, itemsSchema)).rejects.toThrow("Unexpected response");
  });

  it("identifies itself without personal data", async () => {
    const { client, fetch } = clientOf(Response.json([]));

    await client.getJson(URL, itemsSchema);

    expect(fetch.mock.calls[0]?.[1]?.headers).toEqual({ "User-Agent": "Naji/1.0 (+https://naji.live)" });
  });
});
