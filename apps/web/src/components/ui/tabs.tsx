import { Tabs as TabsPrimitive } from "radix-ui";
import * as React from "react";

import { cn } from "@/shared/cn";

const ACTIVE_TRIGGER = '[data-slot="tabs-trigger"][data-state="active"]';

type Indicator = { left: number; width: number };

function Tabs({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return <TabsPrimitive.Root data-slot="tabs" className={cn("flex flex-col gap-2", className)} {...props} />;
}

function TabsList({ className, children, ref, ...props }: React.ComponentProps<typeof TabsPrimitive.List>) {
  const listRef = React.useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = React.useState<Indicator>();

  React.useImperativeHandle(ref, () => listRef.current as HTMLDivElement);

  React.useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;

    const sync = () => {
      const active = list.querySelector<HTMLElement>(ACTIVE_TRIGGER);

      setIndicator(active ? { left: active.offsetLeft, width: active.offsetWidth } : undefined);
    };

    sync();

    const stateChanges = new MutationObserver(sync);

    stateChanges.observe(list, { attributes: true, attributeFilter: ["data-state"], subtree: true });

    if (typeof ResizeObserver === "undefined") {
      return () => stateChanges.disconnect();
    }

    const resizes = new ResizeObserver(sync);

    resizes.observe(list);
    for (const trigger of list.querySelectorAll('[data-slot="tabs-trigger"]')) {
      resizes.observe(trigger);
    }

    return () => {
      stateChanges.disconnect();
      resizes.disconnect();
    };
  }, []);

  return (
    <TabsPrimitive.List
      ref={listRef}
      data-slot="tabs-list"
      className={cn("relative flex min-w-0 border-b border-border", className)}
      {...props}
    >
      {children}
      {indicator && (
        <span
          aria-hidden
          data-slot="tabs-indicator"
          className="pointer-events-none absolute -bottom-px left-0 h-0.5 bg-foreground transition-[translate,width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ width: indicator.width, translate: `${indicator.left}px 0` }}
        />
      )}
    </TabsPrimitive.List>
  );
}

function TabsTrigger({ className, onMouseDown, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  function focusWithoutRing(event: React.MouseEvent<HTMLButtonElement>) {
    onMouseDown?.(event);

    if (event.button === 0 && !event.ctrlKey) {
      event.currentTarget.focus({ focusVisible: false });
    }
  }

  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "relative inline-flex min-h-10 min-w-0 items-center justify-center gap-1.5 px-2 py-1 text-sm font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:pointer-events-none disabled:opacity-50 md:min-h-8 data-[state=active]:text-foreground",
        "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      onMouseDown={focusWithoutRing}
      {...props}
    />
  );
}

function TabsContent({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn(
        "flex-1 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=active]:animate-in data-[state=active]:fade-in-0 data-[state=active]:duration-150",
        className,
      )}
      {...props}
    />
  );
}

export { Tabs, TabsContent, TabsList, TabsTrigger };
