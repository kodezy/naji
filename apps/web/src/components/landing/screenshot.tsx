import { useLocale } from "@/shared/i18n/store";
import { useResolvedTheme } from "@/shared/theme/store";

type ScreenshotProps = { name: "inventory" | "services" | "customers"; alt: string };

export function Screenshot({ name, alt }: ScreenshotProps) {
  const locale = useLocale();
  const theme = useResolvedTheme();

  return (
    <div className="w-full overflow-hidden rounded-xl border bg-background max-sm:[mask-image:linear-gradient(to_right,black_85%,transparent)]">
      <img
        src={`/landing/${name}-${locale}-${theme}.webp`}
        alt={alt}
        width={2000}
        height={920}
        fetchPriority="low"
        draggable={false}
        className="h-auto w-full [mask-image:linear-gradient(to_bottom,black_80%,transparent)] max-sm:w-[200%] max-sm:max-w-none"
      />
    </div>
  );
}
