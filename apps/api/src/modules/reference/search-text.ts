import { foldSearchText } from "@naji/schemas";

export function toSearchText(name: string): string {
  return `\n${foldSearchText(name)}\n`;
}
