import { LOCALE_HEADER } from "@naji/schemas";
import { afterEach, describe, expect, it, vi } from "vitest";

import { authClient } from "../client";
import { setLocale } from "@/shared/i18n/store";

describe("authClient", () => {
  afterEach(() => {
    setLocale("en-US");
  });

  it.each(["pt-BR", "en-US"] as const)("sends the selected language %s with every request", async (locale) => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response("null", { headers: { "content-type": "application/json" } }));

    setLocale(locale);

    await authClient.getSession({ fetchOptions: { customFetchImpl: fetchMock } });

    const init = fetchMock.mock.calls[0]?.[1] as { headers: Headers };

    expect(init.headers.get(LOCALE_HEADER)).toBe(locale);
  });
});
