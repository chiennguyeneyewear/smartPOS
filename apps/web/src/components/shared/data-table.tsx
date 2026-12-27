import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { cn } from "@/lib/utils";

interface DataTableProps<TData> {
  columns: ColumnDef<TData, any>[];
  data: TData[];
  isLoading?: boolean;
  emptyMessage?: string;
  onRowClick?: (row: TData) => void;
  isRowSelected?: (row: TData) => boolean;
  // Renders extra content in its own full-width row directly under a
  // selected row (e.g. the customer detail panel), instead of after the
  // whole table — matching KiotViet's inline row-expansion behavior.
  renderExpandedRow?: (row: TData) => ReactNode;
  // Tighter cell padding, for tables that have to fit many columns without a sideways scrollbar.
  compact?: boolean;
  // How one row looks on a phone. With it, narrow screens get a list of cards instead of a sideways-scrolling table.
  renderCard?: (row: TData) => ReactNode;
  // Adds a checkbox column (header checkbox toggles every currently-rendered row, e.g. for bulk delete).
  // Independent of isRowSelected/onRowClick, which still drive the inline row-expansion highlight.
  selection?: {
    isChecked: (row: TData) => boolean;
    onToggle: (row: TData) => void;
    allChecked: boolean;
    onToggleAll: () => void;
  };
}

export function DataTable<TData>({
  columns,
  data,
  isLoading,
  emptyMessage,
  onRowClick,
  isRowSelected,
  renderExpandedRow,
  compact,
  renderCard,
  selection,
}: DataTableProps<TData>) {
  const isMobile = useIsMobile();
  const asCards = isMobile && !!renderCard;
  const table = useReactTable({ data, columns, getCoreRowModel: getCoreRowModel() });

  // The table can be wider than its scroll container; expanded rows are pinned to the
  // visible width so their content (and buttons) stay reachable without scrolling sideways.
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [visibleWidth, setVisibleWidth] = useState<number>();
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const update = () => setVisibleWidth(el.clientWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [asCards]);

  if (asCards) {
    return (
      <ul className="space-y-2">
        {isLoading && <li className="p-6 text-center text-sm text-muted-foreground">Đang tải dữ liệu...</li>}
        {!isLoading && data.length === 0 && (
          <li className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">
            {emptyMessage ?? "Không có dữ liệu"}
          </li>
        )}
        {!isLoading &&
          table.getRowModel().rows.map((row) => {
            const selected = isRowSelected?.(row.original) ?? false;
            const expanded = selected && !!renderExpandedRow;
            return (
              <li key={row.id} className={cn("rounded-xl border bg-card", selected && "border-primary")}>
                <div className="flex items-start">
                  {selection && (
                    <label className="flex shrink-0 self-stretch pl-3 pr-1 pt-3.5">
                      <input
                        type="checkbox"
                        checked={selection.isChecked(row.original)}
                        onChange={() => selection.onToggle(row.original)}
                      />
                    </label>
                  )}
                  <div
                    role={onRowClick ? "button" : undefined}
                    tabIndex={onRowClick ? 0 : undefined}
                    onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                    className="min-w-0 flex-1 p-3"
                  >
                    {renderCard(row.original)}
                  </div>
                </div>
                {expanded && <div className="border-t p-3">{renderExpandedRow!(row.original)}</div>}
              </li>
            );
          })}
      </ul>
    );
  }

  return (
    <div ref={wrapperRef} className="overflow-auto rounded-lg border bg-card">
      <table className="w-full text-sm">
        <thead className="bg-muted/50">
          {table.getHeaderGroups().map((headerGroup) => (
            <tr key={headerGroup.id}>
              {selection && (
                <th className={cn("w-10", compact ? "px-2.5 py-3" : "p-3")}>
                  <input type="checkbox" checked={selection.allChecked} onChange={selection.onToggleAll} />
                </th>
              )}
              {headerGroup.headers.map((header) => (
                <th
                  key={header.id}
                  className={cn(
                    "whitespace-nowrap text-left text-[13px] font-medium text-muted-foreground",
                    compact ? "px-2.5 py-3" : "p-3",
                  )}
                >
                  {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {isLoading && (
            <tr>
              <td colSpan={columns.length + (selection ? 1 : 0)} className="p-6 text-center text-sm text-muted-foreground">
                Đang tải dữ liệu...
              </td>
            </tr>
          )}
          {!isLoading && data.length === 0 && (
            <tr>
              <td colSpan={columns.length + (selection ? 1 : 0)} className="p-6 text-center text-sm text-muted-foreground">
                {emptyMessage ?? "Không có dữ liệu"}
              </td>
            </tr>
          )}
          {!isLoading &&
            table.getRowModel().rows.map((row) => {
              const selected = isRowSelected?.(row.original) ?? false;
              const expanded = selected && !!renderExpandedRow;
              return (
                <Fragment key={row.id}>
                  <tr
                    onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                    className={cn(
                      "border-t transition-colors hover:bg-accent",
                      onRowClick && "cursor-pointer",
                      selected && "bg-primary/10",
                    )}
                  >
                    {selection && (
                      <td className={compact ? "px-2.5 py-3" : "p-3"} onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selection.isChecked(row.original)}
                          onChange={() => selection.onToggle(row.original)}
                        />
                      </td>
                    )}
                    {row.getVisibleCells().map((cell, i) => (
                      <td
                        key={cell.id}
                        className={cn(
                          "whitespace-nowrap",
                          compact ? "px-2.5 py-3" : "p-3",
                          i === 0 && selected && "border-l-[3px] border-l-primary",
                          i === 0 && selected && (compact ? "pl-[7px]" : "pl-[9px]"),
                        )}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                  {expanded && (
                    <tr className="border-t bg-primary/5">
                      <td colSpan={columns.length + (selection ? 1 : 0)} className="border-l-[3px] border-l-primary p-4">
                        <div className="sticky left-0" style={{ width: visibleWidth ? visibleWidth - 35 : undefined }}>
                          {renderExpandedRow!(row.original)}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
        </tbody>
      </table>
    </div>
  );
}
