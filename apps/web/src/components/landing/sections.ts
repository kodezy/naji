export const LANDING_SECTIONS = ["features", "mcp", "faq"] as const;

export type LandingSection = (typeof LANDING_SECTIONS)[number];
