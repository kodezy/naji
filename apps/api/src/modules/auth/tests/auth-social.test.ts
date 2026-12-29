import { LOCALE_HEADER } from "@naji/schemas";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resetDatabase } from "../../../../test/support/db.js";
import { newAgent, type TestAgent, testApp } from "../../../../test/support/http.js";
import { signUp } from "../../../../test/support/ledger-fixture.js";
import { MCP_URL, PUBLIC_ORIGIN, REDIRECT_URI, TestOAuthProvider } from "../../../../test/support/mcp-client.js";
import { linkPath } from "../../../../test/support/outbox.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";

const EMAIL = "player@mail.com";
const PASSWORD = "correct-horse-battery";
const DISCORD_TOKEN_URL = "https://discord.com/api/oauth2/token";
const DISCORD_PROFILE_URL = "https://discord.com/api/users/@me";

describe("social sign-in", () => {
  const ready = testApp();

  beforeEach(async () => {
    const { app, outbox } = await ready;

    await resetDatabase(app.get(PrismaService));
    await outbox.clear(app);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  afterAll(async () => {
    const { app } = await ready;

    await app.close();
  });

  function stubDiscord({ verified }: { verified: boolean }) {
    const realFetch = globalThis.fetch;

    vi.stubGlobal("fetch", async (input: string | URL | Request, init?: RequestInit) => {
      const url = decodeURIComponent(input instanceof Request ? input.url : String(input));

      if (url === DISCORD_TOKEN_URL) {
        return Response.json({ access_token: "token", token_type: "Bearer", expires_in: 600, scope: "identify email" });
      }

      if (url === DISCORD_PROFILE_URL) {
        return Response.json({
          id: "80351110224678912",
          username: "kodezy",
          global_name: null,
          discriminator: "0",
          avatar: null,
          email: EMAIL,
          verified,
        });
      }

      return realFetch(input, init);
    });
  }

  async function signInWithDiscord(
    headers: Record<string, string> = {},
    answer = "code=code",
    callbackURL = "/inventory",
  ) {
    const { app } = await ready;
    const person = newAgent(app);
    const started = await person
      .post("/api/auth/sign-in/social")
      .set(headers)
      .send({ provider: "discord", callbackURL, errorCallbackURL: "/login" });
    const state = new URL(started.body.url).searchParams.get("state");
    const returned = await person.get(`/api/auth/callback/discord?${answer}&state=${state}`);

    return { person, location: returned.get("Location") };
  }

  async function sessionStatus(person: ReturnType<typeof newAgent>) {
    return (await person.get("/api/me")).status;
  }

  it("returns to the account deletion link after signing in", async () => {
    const link = "/delete-account?token=-aB3_x";

    stubDiscord({ verified: true });

    const { person, location } = await signInWithDiscord({}, "code=code", link);

    expect(location).toMatch(/\/delete-account\?token=-aB3_x$/);
    expect(await sessionStatus(person)).toBe(200);
  });

  it("creates one confirmed account and signs in to it again", async () => {
    const { app, outbox } = await ready;

    stubDiscord({ verified: true });

    const first = await signInWithDiscord();
    const second = await signInWithDiscord();

    expect([first.location, second.location]).toEqual(["/inventory", "/inventory"]);
    expect(await sessionStatus(first.person)).toBe(200);
    expect(await sessionStatus(second.person)).toBe(200);
    expect(await app.get(PrismaService).user.findMany()).toMatchObject([
      { email: EMAIL, name: "kodezy", emailVerified: true },
    ]);
    expect(await outbox.delivered(app)).toHaveLength(0);
  });

  it("signs in to the confirmed account that already has the email", async () => {
    const { app } = await ready;

    await signUp(app, EMAIL);
    stubDiscord({ verified: true });

    const { person, location } = await signInWithDiscord();

    expect(location).toBe("/inventory");
    expect(await sessionStatus(person)).toBe(200);
    expect(await app.get(PrismaService).user.count()).toBe(1);
  });

  it("resumes a pending app connection after a cancelled sign-in and retry", async () => {
    const { app } = await ready;
    const person = newAgent(app);
    const provider = new TestOAuthProvider("mcp:read");
    const registered = await person.post("/api/auth/oauth2/register").send(provider.clientMetadata).expect(201);
    const query = new URLSearchParams({
      client_id: registered.body.client_id,
      redirect_uri: REDIRECT_URI,
      response_type: "code",
      scope: "mcp:read",
      resource: MCP_URL,
      code_challenge: "a".repeat(43),
      code_challenge_method: "S256",
    });
    const requested = await person
      .get(`/api/auth/oauth2/authorize?${query}`)
      .expect(302)
      .expect("Location", /\/login\?/);
    const login = new URL(requested.get("Location") ?? "", PUBLIC_ORIGIN);
    expect(login.pathname).toBe("/login");

    const cancelled = await returnFromDiscord(person, login, "error=access_denied");
    expect(cancelled.pathname).toBe("/login");
    expect(cancelled.searchParams.get("error")).toBe("access_denied");
    expect(cancelled.searchParams.get("sig")).toBe(login.searchParams.get("sig"));
    expect(await sessionStatus(person)).toBe(401);

    stubDiscord({ verified: true });
    const consent = await returnFromDiscord(person, login, "code=code");

    expect(consent.pathname).toBe("/connect");
    expect(consent.searchParams.get("client_id")).toBe(registered.body.client_id);
    expect(await sessionStatus(person)).toBe(200);
  });

  async function returnFromDiscord(person: TestAgent, login: URL, answer: string): Promise<URL> {
    const started = await person
      .post("/api/auth/sign-in/social")
      .send({
        provider: "discord",
        callbackURL: "/",
        errorCallbackURL: login.pathname + login.search,
        oauth_query: login.search.slice(1),
      })
      .expect(200);
    const state = new URL(started.body.url).searchParams.get("state");
    const returned = await person
      .get(`/api/auth/callback/discord?${answer}&state=${state}`)
      .set("Accept", "text/html")
      .expect(302);

    return new URL(returned.get("Location") ?? "", PUBLIC_ORIGIN);
  }

  it.each([
    { local: "unconfirmed", provider: "verified" },
    { local: "confirmed", provider: "unverified" },
  ])("does not link a $provider provider email to an $local account", async ({ local, provider }) => {
    const { app } = await ready;

    if (local === "confirmed") {
      await signUp(app, EMAIL);
    } else {
      await newAgent(app).post("/api/auth/sign-up/email").send({ email: EMAIL, password: PASSWORD, name: "Test User" });
    }

    stubDiscord({ verified: provider === "verified" });

    const { person, location } = await signInWithDiscord();

    expect(location).toBe("/login?error=account_not_linked");
    expect(await sessionStatus(person)).toBe(401);
    expect(await app.get(PrismaService).authAccount.count({ where: { providerId: "discord" } })).toBe(0);
  });

  it("sends one confirmation link on every attempt with an unverified email, and no session", async () => {
    const { app, outbox } = await ready;

    stubDiscord({ verified: false });

    for (const attempt of [1, 2]) {
      const { person, location } = await signInWithDiscord();

      expect(location).toBe("/login?error=email_not_verified");
      expect(await sessionStatus(person)).toBe(401);
      expect((await outbox.delivered(app)).map(({ to }) => to)).toEqual(Array(attempt).fill(EMAIL));
    }

    const confirmed = newAgent(app);

    await confirmed.get(linkPath((await outbox.delivered(app)).at(-1)));

    expect(await sessionStatus(confirmed)).toBe(200);
  });

  it.each([
    ["en-US", "Confirm your email on Naji"],
    ["pt-BR", "Confirme seu e-mail no Naji"],
  ])("writes the confirmation email in the language the sign-in started with: %s", async (locale, subject) => {
    const { app, outbox } = await ready;

    stubDiscord({ verified: false });
    await signInWithDiscord({ [LOCALE_HEADER]: locale });

    expect((await outbox.delivered(app)).map((message) => message.subject)).toEqual([subject]);
  });

  it("returns a cancelled sign-in to /login", async () => {
    const { location } = await signInWithDiscord({}, "error=access_denied");

    expect(location).toBe("/login?error=access_denied");
  });

  it.each([
    ["an unknown state", "code=code&state=expired", "state_mismatch"],
    ["no state", "error=access_denied", "state_not_found"],
  ])("returns a callback with %s to /login", async (_, query, error) => {
    const { app } = await ready;
    const returned = await newAgent(app).get(`/api/auth/callback/discord?${query}`);

    expect(returned.get("Location")).toBe(`/login?error=${error}`);
  });
});
