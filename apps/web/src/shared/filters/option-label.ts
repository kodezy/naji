type Named = { id: string; name: string; gameId?: string };

export function withGameWhenShared(options: Named[], gameNames: Map<string, string>): { id: string; name: string }[] {
  const counts = new Map<string, number>();

  for (const option of options) {
    counts.set(option.name, (counts.get(option.name) ?? 0) + 1);
  }

  return options.map((option) => {
    const game = option.gameId ? gameNames.get(option.gameId) : undefined;
    const shared = (counts.get(option.name) ?? 0) > 1;

    return { id: option.id, name: shared && game ? `${option.name} · ${game}` : option.name };
  });
}
