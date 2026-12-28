export function splitDisplayName(name: string): { firstName: string; lastName: string } {
  const trimmed = name.trim();
  const space = trimmed.indexOf(" ");

  if (space === -1) {
    return { firstName: trimmed, lastName: "" };
  }

  return { firstName: trimmed.slice(0, space), lastName: trimmed.slice(space + 1).trim() };
}

export function initialsFromName(name: string): string {
  const { firstName, lastName } = splitDisplayName(name);
  const letters = `${firstLetter(firstName)}${firstLetter(lastName)}`.toUpperCase();

  return letters || "?";
}

function firstLetter(value: string): string {
  return Array.from(value).find((char) => /\p{L}/u.test(char)) ?? "";
}
