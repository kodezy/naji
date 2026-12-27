export function contentDisposition(disposition: "inline" | "attachment", filename: string): string {
  const ascii = [...filename].map((char) => (isPlainAscii(char) ? char : "_")).join("");

  return `${disposition}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}

function isPlainAscii(char: string): boolean {
  const code = char.codePointAt(0) ?? 0;

  return code >= 0x20 && code <= 0x7e && char !== '"' && char !== "\\";
}
