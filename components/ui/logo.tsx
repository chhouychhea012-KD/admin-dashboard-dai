import Image from "next/image";
import { cn } from "@/lib/utils";

export function LogoMark({
  className,
  showWordmark = true,
}: {
  className?: string;
  showWordmark?: boolean;
}) {
  if (!showWordmark) {
    return (
      <Image
        src="/brand/logo-icon.png"
        alt="ChamNongDai"
        width={128}
        height={128}
        className={cn("size-9 shrink-0 object-contain", className)}
        priority
      />
    );
  }

  return (
    <span className={cn("block w-[200px] max-w-full", className)}>
      <Image
        src="/brand/logo-display.png"
        alt="ChamNongDai · ចំណងដៃ"
        width={2032}
        height={488}
        className="block h-auto w-full dark:hidden"
        priority
      />
      <Image
        src="/brand/logo-display-dark.png"
        alt="ChamNongDai · ចំណងដៃ"
        width={2032}
        height={488}
        className="hidden h-auto w-full dark:block"
        priority
      />
    </span>
  );
}
