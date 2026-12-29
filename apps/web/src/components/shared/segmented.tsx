import { cn } from "@/lib/utils";

// Một hàng nút chọn một trong vài mục, dùng chung cho mọi trang để cách chuyển mục giống nhau.
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T;
  onChange: (value: T) => void;
  options: readonly { value: T; label: string }[];
  className?: string;
}) {
  return (
    <div className={cn("scrollbar-none flex w-full gap-1 overflow-x-auto rounded-lg bg-muted p-1 md:w-fit", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "h-8 flex-1 whitespace-nowrap rounded-md px-4 text-sm transition-colors touch:h-10 max-md:px-2",
            value === o.value ? "bg-card font-medium shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
