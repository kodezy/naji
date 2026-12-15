export type ContextualOption = { id: string; name: string; game?: string };

export function contextualOption({ id, name, game }: ContextualOption, showGameContext: boolean): ContextualOption {
  return showGameContext && game ? { id, name, game } : { id, name };
}

export function optionText({ name, game }: ContextualOption): string {
  return game ? `${name} · ${game}` : name;
}
