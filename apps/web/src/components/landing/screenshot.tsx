import { cn } from "@/shared/cn";
import { useLocale } from "@/shared/i18n/store";
import { useResolvedTheme } from "@/shared/theme/store";

const SHOTS = {
  performance: { width: 2000, height: 1250 },
  inventory: { width: 2000, height: 920 },
  services: { width: 2000, height: 920 },
  customers: { width: 2000, height: 920 },
} as const;

type ScreenshotProps = { name: keyof typeof SHOTS; alt: string };

export function Screenshot({ name, alt }: ScreenshotProps) {
  const locale = useLocale();
  const theme = useResolvedTheme();
  const isHero = name === "performance";
  const source = (shot: string) => `/landing/${shot}-${locale}-${theme}.webp`;

  return (
    <picture
      className={cn(
        "block w-full overflow-hidden rounded-xl border bg-background [&>img]:[mask-image:linear-gradient(to_bottom,black_80%,transparent)]",
        isHero ? "mx-auto max-sm:max-w-xs" : "max-sm:[mask-image:linear-gradient(to_right,black_85%,transparent)]",
      )}
    >
      {isHero && <source media="(max-width: 639px)" srcSet={source("performance-mobile")} width={780} height={1440} />}
      <img
        src={source(name)}
        alt={alt}
        {...SHOTS[name]}
        loading={isHero ? "eager" : "lazy"}
        className={isHero ? "h-auto w-full" : "h-auto w-full max-sm:w-[200%] max-sm:max-w-none"}
      />
    </picture>
  );
}
