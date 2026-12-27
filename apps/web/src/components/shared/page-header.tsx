import type { ReactNode } from "react";
import { useIsMobile } from "@/hooks/use-is-mobile";

interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: ReactNode;
}

export function PageHeader({ title, description, actions }: PageHeaderProps) {
  // On phones the top bar already names the page, so only the buttons are left here.
  const isMobile = useIsMobile();
  if (isMobile && !actions) return null;

  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-3 md:mb-4">
      {!isMobile && (
        <div>
          <h1 className="text-xl font-semibold leading-7">{title}</h1>
          {description && <p className="text-[13px] leading-5 text-muted-foreground">{description}</p>}
        </div>
      )}
      {actions && <div className="flex flex-wrap items-center gap-2 max-md:w-full max-md:justify-end">{actions}</div>}
    </div>
  );
}
