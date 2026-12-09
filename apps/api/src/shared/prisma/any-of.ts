export function anyOf(ids: string[] | undefined) {
  return ids ? { in: ids } : undefined;
}
