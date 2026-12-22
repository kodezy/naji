type SectionHeadingProps = { title: string; description?: string };

export function SectionHeading({ title, description }: SectionHeadingProps) {
  return (
    <div className="flex max-w-xl flex-col gap-3">
      <h2 className="text-2xl font-semibold tracking-tight text-balance">{title}</h2>
      {description && <p className="text-base text-pretty text-muted-foreground">{description}</p>}
    </div>
  );
}
