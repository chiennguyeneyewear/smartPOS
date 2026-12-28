import { useState } from "react";
import { Glasses, Minus, MoreVertical, Plus, Trash2 } from "lucide-react";
import { usePosStore, getLineTotal, getLineUnitDiscount, type CartLine, type PosTab } from "@/stores/pos-store";
import { formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { LineDiscountPopover } from "./line-discount-popover";
import { StaffSelect, InlineStaffSelect } from "./staff-select";
import { ProductArt } from "@/demo/product-art";
import { useIdea } from "@/demo/ideas";

interface CartPanelProps {
  tab: PosTab;
}

function discountText(line: CartLine) {
  return line.discountType === "PERCENT" ? `${line.discountValue.toFixed(2)}%` : formatCurrency(line.discountValue);
}

// Newest line first, numbered in the order the lines were added.
function numberedLines(tab: PosTab) {
  return tab.items.map((line, i) => ({ line, number: i + 1 })).reverse();
}

function useLineActions(tab: PosTab) {
  const updateQuantity = usePosStore((s) => s.updateQuantity);
  const removeItem = usePosStore((s) => s.removeItem);
  const duplicateLine = usePosStore((s) => s.duplicateLine);
  const setLineSeller = usePosStore((s) => s.setLineSeller);
  return {
    setQuantity: (line: CartLine, quantity: number) => updateQuantity(tab.id, line.lineId, quantity),
    remove: (line: CartLine) => removeItem(tab.id, line.lineId),
    duplicate: (line: CartLine) => duplicateLine(tab.id, line.lineId),
    setSeller: (line: CartLine, staffId: string | null) => setLineSeller(tab.id, line.lineId, staffId),
  };
}

// One seller per line is required. When the same person sold everything, this saves picking them again on each
// line; it only fills the empty ones and only when asked, since sales are credited by this.
function FillSellers({ tab, line }: { tab: PosTab; line: CartLine }) {
  const setLineSeller = usePosStore((s) => s.setLineSeller);
  const empty = tab.items.filter((l) => !l.sellerId);
  if (empty.length === 0 || tab.items.find((l) => l.sellerId)?.lineId !== line.lineId) return null;
  return (
    <button
      type="button"
      onClick={() => empty.forEach((l) => setLineSeller(tab.id, l.lineId, line.sellerId))}
      className="shrink-0 rounded-md px-1.5 py-1 text-xs font-medium text-primary hover:bg-primary/5 touch:py-2 touch:text-[13px]"
    >
      Chọn cho {empty.length} món còn lại
    </button>
  );
}

function FitterBlock({ tab }: { tab: PosTab }) {
  const setFitter = usePosStore((s) => s.setFitter);
  return <StaffSelect label="Người đo mắt *" value={tab.fitterId} onChange={(staffId) => setFitter(tab.id, staffId)} />;
}

// Computer and tablet: compact rows next to the product grid.
export function CartPanel({ tab }: CartPanelProps) {
  const actions = useLineActions(tab);
  const drawn = useIdea("tranh");
  const [openDiscountLineId, setOpenDiscountLineId] = useState<string | null>(null);

  if (tab.items.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
        {drawn ? (
          <ProductArt name="Gọng kính" className="focus-in h-24 w-36 rounded-2xl p-3" />
        ) : (
          <Glasses className="h-10 w-10 text-muted-foreground/40" strokeWidth={1.25} />
        )}
        <p className="text-sm font-medium">Chưa có sản phẩm nào</p>
        <p className="text-[13px] text-muted-foreground">Chọn sản phẩm bên phải hoặc gõ mã hàng rồi bấm Enter</p>
      </div>
    );
  }

  return (
    <>
      <div className="min-h-0 flex-1 overflow-auto">
        {numberedLines(tab).map(({ line, number }) => {
          const hasDiscount = getLineUnitDiscount(line) > 0;
          return (
            <div key={line.lineId} className="cart-line border-b px-3 py-2.5 last:border-0">
              <div className="flex items-center gap-2">
                <span className="w-4 shrink-0 text-center text-sm text-muted-foreground">{number}</span>
                <button
                  type="button"
                  onClick={() => actions.remove(line)}
                  title="Bỏ sản phẩm"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive touch:h-10 touch:w-10"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                {drawn && <ProductArt name={line.name} className="h-8 w-10 shrink-0 rounded-md p-0.5" />}
                <span className="shrink-0 text-xs text-muted-foreground">{line.sku}</span>
                <p className="min-w-0 flex-1 text-sm font-medium leading-snug">{line.name}</p>
                <button
                  type="button"
                  onClick={() => actions.duplicate(line)}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground touch:h-10 touch:w-10"
                  title="Thêm dòng cùng sản phẩm"
                >
                  <Plus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setOpenDiscountLineId(line.lineId)}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground touch:h-10 touch:w-10"
                  title="Giá và chiết khấu"
                >
                  <MoreVertical className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-1 flex items-center gap-3 pl-6">
                <QuantityStepper line={line} onChange={(q) => actions.setQuantity(line, q)} />
                <div className="relative flex-1 text-right">
                  <button
                    type="button"
                    onClick={() => setOpenDiscountLineId(line.lineId)}
                    className="text-sm tabular-nums hover:text-primary hover:underline"
                  >
                    {formatCurrency(line.unitPrice)}
                  </button>
                  {hasDiscount && <p className="text-xs text-destructive">-{discountText(line)}</p>}
                  <LineDiscountPopover
                    tabId={tab.id}
                    line={line}
                    open={openDiscountLineId === line.lineId}
                    onOpenChange={(open) => setOpenDiscountLineId(open ? line.lineId : null)}
                  />
                </div>
                <span className="w-28 shrink-0 text-right text-sm font-semibold tabular-nums">
                  {formatCurrency(getLineTotal(line))}
                </span>
              </div>
              <div className="mt-1.5 flex items-center gap-1.5 pl-6">
                <span className="shrink-0 text-xs text-muted-foreground">Người bán</span>
                <InlineStaffSelect value={line.sellerId} onChange={(staffId) => actions.setSeller(line, staffId)} />
                <FillSellers tab={tab} line={line} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="shrink-0 border-t px-4 py-2.5">
        <div className="flex max-w-xs items-end gap-3">
          <FitterBlock tab={tab} />
        </div>
      </div>
    </>
  );
}

function QuantityStepper({ line, onChange }: { line: CartLine; onChange: (quantity: number) => void }) {
  const button =
    "flex h-7 w-7 items-center justify-center rounded-md border text-foreground hover:bg-accent touch:h-10 touch:w-10";
  return (
    <div className="flex shrink-0 items-center gap-1">
      <button type="button" aria-label="Bớt một" onClick={() => onChange(line.quantity - 1)} className={button}>
        <Minus className="h-3.5 w-3.5" />
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={1}
        aria-label="Số lượng"
        value={line.quantity}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-7 w-12 rounded-md border px-1.5 text-center text-sm tabular-nums touch:h-10"
      />
      <button type="button" aria-label="Thêm một" onClick={() => onChange(line.quantity + 1)} className={button}>
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

// Phone: one card per line, with finger-sized buttons.
export function MobileCart({ tab, onBrowse }: CartPanelProps & { onBrowse: () => void }) {
  const actions = useLineActions(tab);
  const drawn = useIdea("tranh");
  const [openDiscountLineId, setOpenDiscountLineId] = useState<string | null>(null);

  if (tab.items.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        {drawn ? (
          <ProductArt name="Gọng kính" className="focus-in h-24 w-36 rounded-2xl p-3" />
        ) : (
          <Glasses className="h-12 w-12 text-muted-foreground/40" strokeWidth={1.25} />
        )}
        <p className="text-sm text-muted-foreground">Giỏ hàng đang trống</p>
        <Button onClick={onBrowse}>Chọn sản phẩm</Button>
      </div>
    );
  }

  return (
    <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain bg-muted/50 p-3">
      {numberedLines(tab).map(({ line }) => {
        const hasDiscount = getLineUnitDiscount(line) > 0;
        return (
          <div key={line.lineId} className="cart-line rounded-xl border bg-card p-3">
            <div className="flex items-start gap-2">
              {drawn && <ProductArt name={line.name} className="h-11 w-11 shrink-0 rounded-lg p-0.5" />}
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-medium leading-snug">{line.name}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{line.sku}</p>
              </div>
              <button
                type="button"
                aria-label="Bỏ sản phẩm"
                onClick={() => actions.remove(line)}
                className="-mr-1.5 -mt-1.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground active:bg-destructive/10 active:text-destructive"
              >
                <Trash2 className="h-[18px] w-[18px]" />
              </button>
            </div>

            <div className="mt-2 flex items-center justify-between gap-3">
              <QuantityStepper line={line} onChange={(q) => actions.setQuantity(line, q)} />
              <span className="text-base font-semibold tabular-nums">{formatCurrency(getLineTotal(line))}</span>
            </div>

            <div className="relative mt-2 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setOpenDiscountLineId(line.lineId)}
                className="flex h-10 items-center gap-1.5 rounded-lg border px-3 text-[13px] tabular-nums active:bg-accent"
              >
                {formatCurrency(line.unitPrice)}
                {hasDiscount ? (
                  <span className="text-destructive">-{discountText(line)}</span>
                ) : (
                  <span className="text-muted-foreground">Sửa giá</span>
                )}
              </button>
              <button
                type="button"
                onClick={() => actions.duplicate(line)}
                className="flex h-10 items-center gap-1 rounded-lg px-2 text-[13px] text-muted-foreground active:bg-accent"
              >
                <Plus className="h-4 w-4" /> Thêm dòng
              </button>
              <LineDiscountPopover
                tabId={tab.id}
                line={line}
                open={openDiscountLineId === line.lineId}
                onOpenChange={(open) => setOpenDiscountLineId(open ? line.lineId : null)}
              />
            </div>

            <div className="mt-2 flex items-center gap-2 border-t pt-2">
              <span className="w-20 shrink-0 text-[13px] text-muted-foreground">Người bán</span>
              <InlineStaffSelect value={line.sellerId} onChange={(staffId) => actions.setSeller(line, staffId)} />
            </div>
            <FillSellers tab={tab} line={line} />
          </div>
        );
      })}

      <div className="rounded-xl border bg-card p-3">
        <FitterBlock tab={tab} />
      </div>
    </div>
  );
}
