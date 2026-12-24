import { Gift } from "lucide-react";
import { cn } from "@/lib/utils";
export function LogoMark({
  className,
  showWordmark = true,
}: {
  className?: string;
  showWordmark?: boolean;
}) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
        <Gift className="size-5" />
      </span>
      {showWordmark && (
        <div className="min-w-0">
          <p className="truncate text-[15px] font-bold leading-none">ChamNongDai</p>
          <p className="mt-1 text-xs text-muted-foreground">ចំណងដៃ</p>
        </div>
      )}
    </div>
  );
}
