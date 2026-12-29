import { useEffect, useRef, useState } from "react";
import { Printer, Share } from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { InvoiceReceipt } from "@/components/shared/invoice-receipt";
import { formatCurrency } from "@/lib/utils";
import { canShareImages, shareImages } from "@/lib/share-image";
import { toast } from "@/stores/toast-store";
import { usePrintReceiptStore, type ReceiptData } from "@/stores/print-receipt-store";

interface PrintReceiptDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: ReceiptData | null;
  title?: string;
  description?: string;
}

export function PrintReceiptDialog({
  open,
  onOpenChange,
  data,
  title = "In hóa đơn",
  description,
}: PrintReceiptDialogProps) {
  const printReceipt = usePrintReceiptStore((s) => s.print);
  const sharing = canShareImages();

  function handlePrint() {
    if (!data) return;
    printReceipt(data);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>

        {description && <p className="text-sm text-muted-foreground">{description}</p>}

        {/* nhìn lại đơn vừa bán trước khi in */}
        {data && <ReceiptPreview data={data} />}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Đóng
          </Button>
          {sharing && data && <ShareReceiptButton data={data} />}
          <Button onClick={handlePrint} disabled={!data} className="gap-1.5">
            <Printer className="h-4 w-4" /> In hóa đơn
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ReceiptPreview({ data }: { data: ReceiptData }) {
  return (
    <div className="rounded-lg border text-sm">
      <p className="flex justify-between gap-3 border-b px-3 py-2 text-muted-foreground">
        <span className="tabular-nums">{data.code}</span>
        <span className="truncate">{data.storeName}</span>
      </p>
      <ul className="max-h-40 space-y-1 overflow-y-auto px-3 py-2">
        {data.items.map((item, i) => (
          <li key={i} className="flex justify-between gap-3">
            <span className="min-w-0 truncate">
              {item.quantity > 1 ? `${item.quantity} × ` : ""}
              {item.name}
            </span>
            <span className="shrink-0 tabular-nums">{formatCurrency(item.lineTotal)}</span>
          </li>
        ))}
      </ul>
      {data.discountAmount > 0 && (
        <p className="flex justify-between gap-3 border-t px-3 py-2">
          <span>Giảm giá</span>
          <span className="tabular-nums">−{formatCurrency(data.discountAmount)}</span>
        </p>
      )}
      <p className="flex items-baseline justify-between gap-3 border-t px-3 py-2">
        <span className="font-medium">Tổng cộng</span>
        <span className="text-2xl font-semibold tabular-nums">{formatCurrency(data.totalAmount)}</span>
      </p>
    </div>
  );
}

// The picture is made as soon as the dialog opens, so the tap goes straight to the share sheet.
function ShareReceiptButton({ data }: { data: ReceiptData }) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setFile(null);
    setFailed(false);
    (async () => {
      const { toBlob } = await import("html-to-image");
      const blob = await toBlob(sheetRef.current!, { pixelRatio: 3, backgroundColor: "#ffffff", skipFonts: true });
      if (!blob) throw new Error("empty");
      if (!cancelled) setFile(new File([blob], `${data.code}.png`, { type: "image/png" }));
    })().catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
    // the orders page builds a new object on every render; the invoice code says whether it changed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.code]);

  async function share() {
    if (!file) return;
    if ((await shareImages([file])) !== "done") toast({ title: "Không gửi được ảnh hóa đơn", variant: "destructive" });
  }

  return (
    <>
      <Button variant="outline" className="gap-1.5" disabled={!file} onClick={share}>
        <Share className="h-4 w-4" /> {failed ? "Không tạo được ảnh" : file ? "Gửi ảnh hóa đơn" : "Đang tạo ảnh..."}
      </Button>
      {/* the printed receipt, drawn out of sight at paper width to photograph */}
      <div aria-hidden className="pointer-events-none fixed left-[-10000px] top-0">
        <div ref={sheetRef} style={{ width: 320, padding: 12, background: "#ffffff" }}>
          <InvoiceReceipt data={data} />
        </div>
      </div>
    </>
  );
}
