import { foldSearchText } from "@naji/schemas";

export function toSearchText(name: string, namePt: string | null | undefined): string {
  const names = [name, namePt ?? ""].map(foldSearchText).filter(Boolean);

  return `\n${names.join("\n")}\n`;
}
