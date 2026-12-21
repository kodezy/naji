import { oauthProviderClient } from "@better-auth/oauth-provider/client";
import { LOCALE_HEADER } from "@naji/schemas";
import { createAuthClient } from "better-auth/react";

import { getLocale } from "@/shared/i18n/store";

export const authClient = createAuthClient({
  basePath: "/api/auth",
  plugins: [oauthProviderClient()],
  fetchOptions: {
    onRequest: ({ headers }) => {
      headers.set(LOCALE_HEADER, getLocale());
    },
  },
});
