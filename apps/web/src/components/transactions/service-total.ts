const MINUTES_PER_HOUR = 60n;

export function hourlyTotal(rate: string, minutes: number): string | undefined {
  const cents = toCents(rate);

  if (cents === undefined || !Number.isSafeInteger(minutes) || minutes < 0) {
    return undefined;
  }

  const scaled = cents * BigInt(minutes);
  const quotient = scaled / MINUTES_PER_HOUR;
  const doubledRemainder = (scaled % MINUTES_PER_HOUR) * 2n;
  const roundUp =
    doubledRemainder > MINUTES_PER_HOUR || (doubledRemainder === MINUTES_PER_HOUR && quotient % 2n === 1n);

  return fromCents(roundUp ? quotient + 1n : quotient);
}

export function totalMinutes(hours: string, minutes: string): number | undefined {
  const parts = [hours.trim(), minutes.trim()];

  if (parts.every((part) => part === "")) {
    return undefined;
  }

  if (!parts.every((part) => part === "" || /^\d{1,7}$/.test(part))) {
    return Number.NaN;
  }

  return Number(parts[0] || 0) * 60 + Number(parts[1] || 0);
}

function toCents(decimal: string): bigint | undefined {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(decimal);

  if (!match) {
    return undefined;
  }

  return BigInt(match[1] ?? "0") * 100n + BigInt((match[2] ?? "").padEnd(2, "0") || "0");
}

function fromCents(cents: bigint): string {
  const whole = cents / 100n;
  const fraction = String(cents % 100n).padStart(2, "0");

  return `${whole}.${fraction}`;
}
