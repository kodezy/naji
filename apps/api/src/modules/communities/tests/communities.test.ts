import { apiErrorSchema, communitySchema, communitySummarySchema, MAX_FILTER_IDS } from "@naji/schemas";
import type { Response } from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { resetDatabase } from "../../../../test/support/db.js";
import { type TestAgent, testApp } from "../../../../test/support/http.js";
import { signUp } from "../../../../test/support/ledger-fixture.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";

const OVERLAP_ROUNDS = 12;

describe("communities", () => {
  const ready = testApp();

  beforeEach(async () => {
    const { app } = await ready;

    await resetDatabase(app.get(PrismaService));
  });

  afterAll(async () => {
    const { app } = await ready;

    await app.close();
  });

  async function signedUp(email = "player@mail.com"): Promise<TestAgent> {
    const { app } = await ready;

    return signUp(app, email);
  }

  async function createCommunity(agent: TestAgent, body: Record<string, unknown>) {
    const response = await agent.post("/api/communities").send(body);

    expect(response.status).toBe(201);

    return communitySchema.parse(response.body);
  }

  it("starts with an empty list", async () => {
    const agent = await signedUp();
    const response = await agent.get("/api/communities");

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it("uses the default icon when none is sent and keeps a chosen one", async () => {
    const agent = await signedUp();
    const guild = await agent.post("/api/communities").send({ name: "Guild" });
    const custom = await createCommunity(agent, { name: "Forum", icon: "discord" });

    expect(guild.status).toBe(201);
    expect(guild.body).toEqual({ id: expect.any(String), name: "Guild", icon: "users-round", link: null, note: null });
    expect(custom.icon).toBe("discord");
  });

  it("stores a link and a note, trimmed", async () => {
    const agent = await signedUp();
    const community = await createCommunity(agent, {
      name: " Guild ",
      link: " https://discord.gg/abc ",
      note: " Trades on weekends ",
    });

    expect(community).toMatchObject({ name: "Guild", link: "https://discord.gg/abc", note: "Trades on weekends" });
  });

  it.each(["javascript:alert(1)", "mailto:a@b.com", "discord.gg/abc", "ftp://host/file"])(
    "rejects %s as a link",
    async (link) => {
      const agent = await signedUp();
      const response = await agent.post("/api/communities").send({ name: "Guild", link });

      expect(response.status).toBe(400);
    },
  );

  it("rejects removed fields on writes and unknown icons", async () => {
    const agent = await signedUp();
    const community = await createCommunity(agent, { name: "Guild" });

    expect((await agent.post("/api/communities").send({ name: "A", network: "DISCORD" })).status).toBe(400);
    expect((await agent.patch(`/api/communities/${community.id}`).send({ name: "A", network: "DISCORD" })).status).toBe(
      400,
    );
    expect((await agent.post("/api/communities").send({ name: "A", icon: "rocket" })).status).toBe(400);
  });

  it("rejects a duplicate name in any letter case, per user", async () => {
    const agent = await signedUp();

    await createCommunity(agent, { name: "Guild" });

    const duplicate = await agent.post("/api/communities").send({ name: "gUILD" });

    expect(duplicate.status).toBe(409);
    expect(apiErrorSchema.parse(duplicate.body).code).toBe("DUPLICATE_NAME");

    const other = await signedUp("other@mail.com");

    await createCommunity(other, { name: "Guild" });
  });

  it("updates fields, clears the link and the note, and rejects an empty update", async () => {
    const agent = await signedUp();
    const community = await createCommunity(agent, {
      name: "Guild",
      icon: "discord",
      link: "https://discord.gg/abc",
      note: "Hi",
    });
    const renamed = await agent.patch(`/api/communities/${community.id}`).send({ name: "Clan" });

    expect(renamed.status).toBe(200);
    expect(communitySchema.parse(renamed.body)).toMatchObject({ name: "Clan", icon: "discord" });

    const cleared = await agent
      .patch(`/api/communities/${community.id}`)
      .send({ icon: "crown", link: null, note: null });

    expect(communitySchema.parse(cleared.body)).toMatchObject({ icon: "crown", link: null, note: null });
    expect((await agent.patch(`/api/communities/${community.id}`).send({})).status).toBe(400);
  });

  it("rejects renaming onto another community's name", async () => {
    const agent = await signedUp();

    await createCommunity(agent, { name: "Guild" });

    const clan = await createCommunity(agent, { name: "Clan" });
    const response = await agent.patch(`/api/communities/${clan.id}`).send({ name: "GUILD" });

    expect(response.status).toBe(409);
  });

  it("answers 404 for another user's community on update and delete", async () => {
    const agent = await signedUp();
    const other = await signedUp("other@mail.com");
    const community = await createCommunity(agent, { name: "Guild" });

    expect((await other.patch(`/api/communities/${community.id}`).send({ name: "Mine" })).status).toBe(404);
    expect((await other.delete(`/api/communities/${community.id}`)).status).toBe(404);
    expect((await other.get("/api/communities")).body).toEqual([]);
  });

  it("deletes a community with members and leaves the customers", async () => {
    const agent = await signedUp();
    const community = await createCommunity(agent, { name: "Guild" });
    const customer = (await agent.post("/api/customers").send({ name: "Ana", communityIds: [community.id] })).body.id;

    expect((await agent.delete(`/api/communities/${community.id}`)).status).toBe(204);
    expect((await agent.get("/api/communities")).body).toEqual([]);

    const customers = (await agent.get("/api/customers")).body;

    expect(customers).toHaveLength(1);
    expect(customers[0]).toMatchObject({ id: customer, communities: [] });
  });

  it("lists communities by name with their members and searches by name", async () => {
    const agent = await signedUp();
    const guild = await createCommunity(agent, { name: "Guild" });

    await createCommunity(agent, { name: "Alpha" });
    await agent.post("/api/customers").send({ name: "Bruno", communityIds: [guild.id] });
    await agent.post("/api/customers").send({ name: "Ana", communityIds: [guild.id] });

    const list = z.array(communitySummarySchema).parse((await agent.get("/api/communities")).body);

    expect(list.map(({ name }) => name)).toEqual(["Alpha", "Guild"]);
    expect(list[0]?.members).toEqual([]);
    expect(list[1]?.members.map(({ name }) => name)).toEqual(["Ana", "Bruno"]);

    const found = z.array(communitySummarySchema).parse((await agent.get("/api/communities?q=gui")).body);

    expect(found.map(({ name }) => name)).toEqual(["Guild"]);
  });

  describe("members", () => {
    async function createCustomer(agent: TestAgent, name: string, communityIds?: string[]): Promise<string> {
      const response = await agent.post("/api/customers").send({ name, communityIds });

      expect(response.status).toBe(201);

      return response.body.id;
    }

    async function membersOf(agent: TestAgent, id: string) {
      const list = z.array(communitySummarySchema).parse((await agent.get("/api/communities")).body);

      return list.find((community) => community.id === id)?.members.map(({ name }) => name);
    }

    it("creates a community with its members", async () => {
      const agent = await signedUp();
      const ana = await createCustomer(agent, "Ana");
      const bruno = await createCustomer(agent, "Bruno");
      const community = await createCommunity(agent, { name: "Guild", customerIds: [bruno, ana] });

      expect(await membersOf(agent, community.id)).toEqual(["Ana", "Bruno"]);
    });

    it("replaces the members when customerIds is sent and keeps them when it is not", async () => {
      const agent = await signedUp();
      const ana = await createCustomer(agent, "Ana");
      const bruno = await createCustomer(agent, "Bruno");
      const community = await createCommunity(agent, { name: "Guild", customerIds: [ana] });

      await agent.patch(`/api/communities/${community.id}`).send({ note: "x" });

      expect(await membersOf(agent, community.id)).toEqual(["Ana"]);

      const replaced = await agent.patch(`/api/communities/${community.id}`).send({ customerIds: [bruno] });

      expect(replaced.status).toBe(200);
      expect(await membersOf(agent, community.id)).toEqual(["Bruno"]);

      await agent.patch(`/api/communities/${community.id}`).send({ customerIds: [] });

      expect(await membersOf(agent, community.id)).toEqual([]);
    });

    it("edits the members of a community that grew past the filter limit from the customer side", async () => {
      const agent = await signedUp();
      const community = await createCommunity(agent, { name: "Guild" });
      const customerIds: string[] = [];

      for (let index = 0; index < MAX_FILTER_IDS + 2; index += 1) {
        customerIds.push(await createCustomer(agent, `Customer ${index}`, [community.id]));
      }

      const response = await agent
        .patch(`/api/communities/${community.id}`)
        .send({ customerIds: customerIds.slice(1) });

      expect(response.status).toBe(200);
      expect(await membersOf(agent, community.id)).toHaveLength(MAX_FILTER_IDS + 1);
      expect(await membersOf(agent, community.id)).not.toContain("Customer 0");
    });

    it.each<[string, (agent: TestAgent, guild: string, ana: string, bruno: string) => PromiseLike<Response>[]]>([
      [
        "two edits name different customers",
        (agent, guild, ana, bruno) => [
          agent.patch(`/api/communities/${guild}`).send({ customerIds: [ana] }),
          agent.patch(`/api/communities/${guild}`).send({ customerIds: [bruno] }),
        ],
      ],
      [
        "two edits name the same customer",
        (agent, guild, ana) => [
          agent.patch(`/api/communities/${guild}`).send({ customerIds: [ana] }),
          agent.patch(`/api/communities/${guild}`).send({ customerIds: [ana] }),
        ],
      ],
      [
        "the community and the customer name each other",
        (agent, guild, ana) => [
          agent.patch(`/api/communities/${guild}`).send({ customerIds: [ana] }),
          agent.patch(`/api/customers/${ana}`).send({ communityIds: [guild] }),
        ],
      ],
    ])("keeps one member when %s at once", async (_case, edit) => {
      const agent = await signedUp();

      for (let round = 0; round < OVERLAP_ROUNDS; round += 1) {
        const ana = await createCustomer(agent, `Ana ${round}`);
        const bruno = await createCustomer(agent, `Bruno ${round}`);
        const guild = await createCommunity(agent, { name: `Guild ${round}` });
        const results = await Promise.all(edit(agent, guild.id, ana, bruno));

        expect(results.map(({ status }) => status)).toEqual([200, 200]);
        expect(await membersOf(agent, guild.id)).toHaveLength(1);
      }
    });

    it("rejects a customer that is not the user's and creates nothing", async () => {
      const agent = await signedUp();
      const other = await signedUp("other@mail.com");
      const foreign = await createCustomer(other, "Zed");
      const community = await createCommunity(agent, { name: "Guild" });

      const created = await agent.post("/api/communities").send({ name: "Clan", customerIds: [foreign] });
      const updated = await agent.patch(`/api/communities/${community.id}`).send({ customerIds: [foreign] });

      expect(created.status).toBe(422);
      expect(apiErrorSchema.parse(created.body).code).toBe("INVALID_REFERENCE");
      expect(updated.status).toBe(422);
      expect(z.array(communitySummarySchema).parse((await agent.get("/api/communities")).body)).toHaveLength(1);
    });

    it("rejects repeated customer ids", async () => {
      const agent = await signedUp();
      const ana = await createCustomer(agent, "Ana");
      const response = await agent.post("/api/communities").send({ name: "Guild", customerIds: [ana, ana] });

      expect(response.status).toBe(400);
    });
  });

  it("rejects a period whose end is before its start", async () => {
    const agent = await signedUp();

    expect((await agent.get("/api/communities?from=2026-11-10&to=2026-11-01")).status).toBe(400);
  });
});
