-- Removes the TN/CN (tiểu ngạch / chính ngạch) goods type. DESTRUCTIVE: the data in this column is lost.
ALTER TABLE "invoice_items" DROP COLUMN "goodsType";

DROP TYPE "GoodsType";
