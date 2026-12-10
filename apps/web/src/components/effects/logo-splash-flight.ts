export const LOGO_TARGET_ATTRIBUTE = "data-logo-target";

export type LogoFlight = {
  x: number;
  y: number;
  scale: number;
};

export function measureLogoFlight(mark: HTMLElement | null): LogoFlight | null {
  const target = document.querySelector<HTMLElement>(`[${LOGO_TARGET_ATTRIBUTE}]`);

  if (!mark || !target) {
    return null;
  }

  const from = mark.getBoundingClientRect();
  const to = target.getBoundingClientRect();

  if (from.width === 0 || to.width === 0) {
    return null;
  }

  return {
    x: to.left + to.width / 2 - (from.left + from.width / 2),
    y: to.top + to.height / 2 - (from.top + from.height / 2),
    scale: to.width / from.width,
  };
}
