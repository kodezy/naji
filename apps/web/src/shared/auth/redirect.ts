export function safeRedirect(target: unknown): string {
  const { origin } = window.location;

  if (typeof target !== "string" || !target.startsWith("/") || !URL.canParse(target, origin)) {
    return "/";
  }

  return new URL(target, origin).origin === origin ? target : "/";
}
