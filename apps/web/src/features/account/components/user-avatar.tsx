import { initialsFromName } from "@/features/account/utils/display-name";
import { cn } from "@/shared/cn";

type UserAvatarProps = {
  name: string;
  image?: string | null;
  className?: string;
};

export function UserAvatar({ name, image, className }: UserAvatarProps) {
  if (image) {
    return <img src={image} alt="" className={cn("size-6 shrink-0 rounded-full object-cover", className)} />;
  }

  return (
    <span
      aria-hidden
      className={cn(
        "flex size-6 shrink-0 items-center justify-center rounded-full bg-sidebar-accent text-[10px] font-medium text-sidebar-foreground",
        className,
      )}
    >
      {initialsFromName(name)}
    </span>
  );
}
