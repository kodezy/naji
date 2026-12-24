export function containsText(search: string | undefined) {
  return search ? { contains: escapeLike(search), mode: "insensitive" as const } : undefined;
}

export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, "\\$&");
}
