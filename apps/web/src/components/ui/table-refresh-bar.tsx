type TableRefreshBarProps = { active: boolean; label: string };

export function TableRefreshBar({ active, label }: TableRefreshBarProps) {
  return (
    <div className="h-0.5" aria-hidden={!active}>
      {active && (
        <div role="progressbar" aria-label={label} className="h-full w-full animate-pulse bg-muted-foreground" />
      )}
    </div>
  );
}
