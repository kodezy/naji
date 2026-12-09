export function fromIsoDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function fromIsoDateTime(value: string): Date {
  return new Date(`${value}:00.000Z`);
}

export function toIsoDateTime(date: Date): string {
  return date.toISOString().slice(0, 16);
}

export function endOfIsoDate(value: string): Date {
  return new Date(`${value}T23:59:59.999Z`);
}
