export function parseIds(value: string | undefined): string[] {
  return [
    ...new Set(
      (value ?? "")
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean),
    ),
  ];
}

export function joinIds(ids: string[]): string | undefined {
  return ids.length > 0 ? [...new Set(ids)].join(",") : undefined;
}
