import type { AddressInfo } from "node:net";

import type { OAuthClientProvider } from "@modelcontextprotocol/sdk/client/auth.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { OAuthClientInformationMixed, OAuthTokens } from "@modelcontextprotocol/sdk/shared/auth.js";
import type { INestApplication } from "@nestjs/common";

import type { TestAgent } from "./http.js";

export const PUBLIC_ORIGIN = "http://localhost:5173";

export const MCP_URL = `${PUBLIC_ORIGIN}/api/mcp`;

export const REDIRECT_URI = "http://localhost:9999/callback";

export type Consent = { accept: boolean; scope?: string };

export class TestOAuthProvider implements OAuthClientProvider {
  authorizationUrl: URL | undefined;
  information: OAuthClientInformationMixed | undefined;
  issuedTokens: OAuthTokens | undefined;
  private verifier = "";

  constructor(private readonly scope: string) {}

  get redirectUrl(): string {
    return REDIRECT_URI;
  }

  get clientMetadata() {
    return {
      client_name: "Test app",
      redirect_uris: [REDIRECT_URI],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
      scope: this.scope,
    };
  }

  clientInformation(): OAuthClientInformationMixed | undefined {
    return this.information;
  }

  saveClientInformation(information: OAuthClientInformationMixed): void {
    this.information = information;
  }

  tokens(): OAuthTokens | undefined {
    return this.issuedTokens;
  }

  saveTokens(tokens: OAuthTokens): void {
    this.issuedTokens = tokens;
  }

  redirectToAuthorization(url: URL): void {
    this.authorizationUrl = url;
  }

  saveCodeVerifier(codeVerifier: string): void {
    this.verifier = codeVerifier;
  }

  codeVerifier(): string {
    return this.verifier;
  }
}

export async function listen(app: INestApplication): Promise<string> {
  const server = app.getHttpServer();

  if (!server.listening) {
    await app.listen(0);
  }

  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

export function fetchThrough(origin: string): typeof fetch {
  return (input, init) => {
    const original = input instanceof Request ? input.url : String(input);
    const target = original.startsWith(PUBLIC_ORIGIN) ? `${origin}${original.slice(PUBLIC_ORIGIN.length)}` : original;

    return fetch(input instanceof Request ? new Request(target, input) : target, init);
  };
}

export async function approve(agent: TestAgent, authorizationUrl: URL, consent: Consent): Promise<URL> {
  const authorize = await agent.get(`${authorizationUrl.pathname}${authorizationUrl.search}`);
  const location = authorize.get("Location") ?? "";
  const next = new URL(location, PUBLIC_ORIGIN);

  if (next.origin === new URL(REDIRECT_URI).origin) {
    return next;
  }

  const response = await agent.post("/api/auth/oauth2/consent").send({
    accept: consent.accept,
    ...(consent.scope === undefined ? {} : { scope: consent.scope }),
    oauth_query: next.search.slice(1),
  });

  const { url } = response.body as { url?: string };

  if (!url) {
    throw new Error(`Consent failed: ${JSON.stringify(response.body)}`);
  }

  return new URL(url);
}

export async function connectMcp(
  app: INestApplication,
  agent: TestAgent,
  options: { scope?: string; requestScope?: string; consent?: Consent } = {},
): Promise<{ client: Client; provider: TestOAuthProvider; transport: StreamableHTTPClientTransport; origin: string }> {
  const scope = options.scope ?? "mcp:read mcp:write mcp:delete offline_access";
  const origin = await listen(app);
  const provider = new TestOAuthProvider(scope);
  const transport = new StreamableHTTPClientTransport(new URL(MCP_URL), {
    authProvider: provider,
    fetch: fetchThrough(origin),
  });
  const client = new Client({ name: "test-client", version: "1.0.0" });

  const firstAttempt = await client.connect(transport).then(
    () => undefined,
    (error: unknown) => error,
  );

  if (!provider.authorizationUrl) {
    throw new Error(`No authorization request was started: ${String(firstAttempt)}`);
  }

  const authorizationUrl = new URL(provider.authorizationUrl);

  if (options.requestScope !== undefined) {
    authorizationUrl.searchParams.set("scope", options.requestScope);
  }

  const redirect = await approve(agent, authorizationUrl, options.consent ?? { accept: true });
  const code = redirect.searchParams.get("code");

  if (!code) {
    throw new Error(`No authorization code: ${redirect.search}`);
  }

  await transport.finishAuth(code);

  const connected = new StreamableHTTPClientTransport(new URL(MCP_URL), {
    authProvider: provider,
    fetch: fetchThrough(origin),
  });
  const connectedClient = new Client({ name: "test-client", version: "1.0.0" });

  await connectedClient.connect(connected);

  return { client: connectedClient, provider, transport: connected, origin };
}
