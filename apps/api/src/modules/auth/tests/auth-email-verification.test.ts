import { LOCALE_HEADER } from "@naji/schemas";
import { createEmailVerificationToken } from "better-auth/api";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { resetDatabase } from "../../../../test/support/db.js";
import { loadTestConfig, newAgent, testApp } from "../../../../test/support/http.js";
import { signUp } from "../../../../test/support/ledger-fixture.js";
import { linkPath } from "../../../../test/support/outbox.js";
import { PrismaService } from "../../../shared/prisma/prisma.service.js";

const PASSWORD = "correct-horse-battery";
const EMAIL = "player@mail.com";

describe("email verification", () => {
  const ready = testApp((config) => {
    config.mail.retryDelayMs = 50;
  });

  beforeEach(async () => {
    const { app, outbox } = await ready;

    await resetDatabase(app.get(PrismaService));
    await outbox.clear(app);
  });

  afterAll(async () => {
    const { app } = await ready;

    await app.close();
  });

  async function signUpUnverified(email = EMAIL, headers: Record<string, string> = {}) {
    const { app, outbox } = await ready;
    const response = await newAgent(app)
      .post("/api/auth/sign-up/email")
      .set(headers)
      .send({ email, password: PASSWORD, name: "Test User" });

    expect(response.status).toBe(200);

    return { response, link: (await outbox.delivered(app)).at(-1) };
  }

  async function userOf(email = EMAIL) {
    const { app } = await ready;

    return app.get(PrismaService).user.findUniqueOrThrow({ where: { email } });
  }

  it("creates an unverified user without a session and sends one confirmation link to /login", async () => {
    const { app, outbox } = await ready;
    const { response } = await signUpUnverified();

    expect(response.get("Set-Cookie")).toBeUndefined();
    expect(await userOf()).toMatchObject({ emailVerified: false });

    const messages = await outbox.delivered(app);

    expect(messages).toHaveLength(1);
    expect(messages[0]?.to).toBe(EMAIL);
    expect(new URLSearchParams(linkPath(messages[0]).split("?")[1]).get("callbackURL")).toBe("/login");
  });

  it("sends the link to /login even when the client asks for another callback", async () => {
    const { app, outbox } = await ready;

    await newAgent(app)
      .post("/api/auth/sign-up/email")
      .send({ email: EMAIL, password: PASSWORD, name: "Test User", callbackURL: "/" });

    const [message] = await outbox.delivered(app);

    expect(linkPath(message)).toContain("callbackURL=%2Flogin");
  });

  it("creates the account when the mail provider fails and delivers the link once it is back", async () => {
    const { app, outbox } = await ready;

    outbox.failing = true;

    const { response, link } = await signUpUnverified();

    expect(response.status).toBe(200);
    expect(await userOf()).toMatchObject({ emailVerified: false });
    expect(link).toBeUndefined();

    outbox.failing = false;

    await vi.waitFor(async () => {
      expect((await outbox.delivered(app)).map(({ to }) => to)).toEqual([EMAIL]);
    });
  });

  it("answers a sign-up with a registered email like a new one and warns the owner", async () => {
    const { app, outbox } = await ready;
    const { response: first } = await signUpUnverified();

    await outbox.clear(app);

    const second = await newAgent(app)
      .post("/api/auth/sign-up/email")
      .send({ email: EMAIL, password: "another-secret-phrase", name: "Someone Else" });

    expect(second.status).toBe(first.status);
    expect(Object.keys(second.body)).toEqual(Object.keys(first.body));
    expect(second.get("Set-Cookie")).toBeUndefined();
    expect(await app.get(PrismaService).user.count()).toBe(1);
    expect(await userOf()).toMatchObject({ name: "Test User" });

    const messages = await outbox.delivered(app);

    expect(messages).toHaveLength(1);
    expect(messages[0]?.to).toBe(EMAIL);
    expect(messages[0]?.text).toContain("http://localhost:5173/login");
    expect(messages[0]?.text).toContain("http://localhost:5173/forgot-password");
  });

  it("verifies the user and signs them in through the emailed link", async () => {
    const { app } = await ready;
    const { link } = await signUpUnverified();
    const person = newAgent(app);
    const opened = await person.get(linkPath(link));

    expect(opened.status).toBe(302);
    expect(opened.get("Location")).toBe("/login");
    expect(await userOf()).toMatchObject({ emailVerified: true });
    expect((await person.get("/api/me")).status).toBe(200);
  });

  it("creates no second session when the link is opened again", async () => {
    const { app } = await ready;
    const { link } = await signUpUnverified();

    await newAgent(app).get(linkPath(link));

    const again = newAgent(app);
    const opened = await again.get(linkPath(link));

    expect(opened.status).toBe(302);
    expect(opened.get("Location")).toBe("/login");
    expect(opened.get("Set-Cookie")).toBeUndefined();
    expect((await again.get("/api/me")).status).toBe(401);
  });

  it("redirects a tampered link to /login with INVALID_TOKEN and verifies nobody", async () => {
    const { app } = await ready;
    const { link } = await signUpUnverified();
    const opened = await newAgent(app).get(linkPath(link).replace(/token=[^&]+/, "token=not-a-token"));

    expect(opened.get("Location")).toBe("/login?error=INVALID_TOKEN");
    expect(await userOf()).toMatchObject({ emailVerified: false });
  });

  it("redirects an expired link to /login with TOKEN_EXPIRED and verifies nobody", async () => {
    const { app } = await ready;

    await signUpUnverified();

    const token = await createEmailVerificationToken(loadTestConfig().authSecret, EMAIL, undefined, -60);
    const opened = await newAgent(app).get(`/api/auth/verify-email?token=${token}&callbackURL=%2Flogin`);

    expect(opened.get("Location")).toBe("/login?error=TOKEN_EXPIRED");
    expect(await userOf()).toMatchObject({ emailVerified: false });
  });

  it("refuses an unverified sign-in with the right password and sends nothing", async () => {
    const { app, outbox } = await ready;

    await signUpUnverified();
    await outbox.clear(app);

    const response = await newAgent(app).post("/api/auth/sign-in/email").send({ email: EMAIL, password: PASSWORD });

    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({ code: "EMAIL_NOT_VERIFIED" });
    expect(response.get("Set-Cookie")).toBeUndefined();
    expect(await outbox.delivered(app)).toHaveLength(0);
  });

  it("answers a wrong password the same for verified, unverified, and unknown emails", async () => {
    const { app, outbox } = await ready;

    await signUp(app, "verified@mail.com");
    await signUpUnverified("unverified@mail.com");
    await outbox.clear(app);

    const responses = await Promise.all(
      ["verified@mail.com", "unverified@mail.com", "unknown@mail.com"].map((email) =>
        newAgent(app).post("/api/auth/sign-in/email").send({ email, password: "wrong-password-here" }),
      ),
    );

    expect(new Set(responses.map(({ status }) => status))).toEqual(new Set([401]));
    expect(new Set(responses.map(({ body }) => JSON.stringify(body))).size).toBe(1);
    expect(await outbox.delivered(app)).toHaveLength(0);
  });

  it("does not redirect a verified user's sign-in", async () => {
    const { app } = await ready;

    await signUp(app);

    const response = await newAgent(app).post("/api/auth/sign-in/email").send({ email: EMAIL, password: PASSWORD });

    expect(response.status).toBe(200);
    expect(response.body.redirect).toBeFalsy();
    expect(response.body.url).toBeUndefined();
  });

  it("resends the link only for an unverified account, with an identical answer for every email", async () => {
    const { app, outbox } = await ready;

    await signUp(app, "verified@mail.com");
    await signUpUnverified("unverified@mail.com");
    await outbox.clear(app);

    const responses = [];

    for (const email of ["unknown@mail.com", "verified@mail.com", "unverified@mail.com"]) {
      responses.push(
        await newAgent(app).post("/api/auth/send-verification-email").send({ email, callbackURL: "/login" }),
      );
    }

    expect(new Set(responses.map(({ status }) => status))).toEqual(new Set([200]));
    expect(new Set(responses.map(({ body }) => JSON.stringify(body))).size).toBe(1);
    expect((await outbox.delivered(app)).map(({ to }) => to)).toEqual(["unverified@mail.com"]);
  });

  it.each([
    ["en-US", "en-US", "Confirm your email on Naji"],
    ["pt-BR", "pt-BR", "Confirme seu e-mail no Naji"],
    ["an unknown locale", "fr-FR", "Confirme seu e-mail no Naji"],
  ])("writes the email for %s", async (_, header, subject) => {
    const { link } = await signUpUnverified(EMAIL, { [LOCALE_HEADER]: header });

    expect(link?.subject).toBe(subject);
  });

  it("writes the email in Portuguese without the locale header", async () => {
    const { link } = await signUpUnverified();

    expect(link?.subject).toBe("Confirme seu e-mail no Naji");
  });
});
