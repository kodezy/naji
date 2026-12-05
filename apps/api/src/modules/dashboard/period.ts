const DAY_MS = 86_400_000;

export function previousPeriod(from: string, to: string): { from: string; to: string } {
  const start = new Date(`${from}T00:00:00Z`).getTime();
  const days = Math.round((new Date(`${to}T00:00:00Z`).getTime() - start) / DAY_MS) + 1;

  return {
    from: new Date(start - days * DAY_MS).toISOString().slice(0, 10),
    to: new Date(start - DAY_MS).toISOString().slice(0, 10),
  };
}
