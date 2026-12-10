import type { QueryClient } from "@tanstack/react-query";
import type { AnyRouter } from "@tanstack/react-router";

const PUBLIC_PATHS = new Set(["/login", "/signup"]);

let ending: Promise<void> | undefined;

export function endSession(router: AnyRouter, queryClient: QueryClient): Promise<void> {
  ending ??= leaveSession(router, queryClient).finally(() => {
    ending = undefined;
  });

  return ending;
}

async function leaveSession(router: AnyRouter, queryClient: QueryClient): Promise<void> {
  const { pathname, href } = router.state.location;

  if (PUBLIC_PATHS.has(pathname)) {
    return;
  }

  queryClient.clear();

  await router.navigate({ to: "/login", search: { redirect: href } });
}
