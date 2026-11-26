-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "customers" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bills" (
    "bill_serial_number" TEXT NOT NULL,
    "print_operation_id" TEXT NOT NULL,
    "customer_id" TEXT NOT NULL,
    "seller_name" TEXT,
    "orderNumber" TEXT,
    "discount" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "extra_discount" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "exchange_value" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "advance_paid" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "final_total" DECIMAL(12,2) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bills_pkey" PRIMARY KEY ("bill_serial_number")
);

-- CreateTable
CREATE TABLE "bill_items" (
    "id" TEXT NOT NULL,
    "bill_serial_number" TEXT NOT NULL,
    "product_code" TEXT,
    "item_code" TEXT,
    "category_name" TEXT,
    "description" TEXT,
    "metal" TEXT,
    "carat" TEXT,
    "purity" DOUBLE PRECISION,
    "net_weight" DECIMAL(10,3),
    "wastage_percent" DECIMAL(5,2),
    "wastage_gram" DECIMAL(10,3),
    "making" DECIMAL(12,2),
    "stones_total" DECIMAL(12,2),
    "item_total" DECIMAL(12,2) NOT NULL,
    "worker_name" TEXT,
    "image_url" TEXT,
    "advance" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bill_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "item_stones" (
    "id" TEXT NOT NULL,
    "bill_item_id" TEXT NOT NULL,
    "name" TEXT,
    "weight" DECIMAL(10,3),
    "quantity" INTEGER,
    "price" DECIMAL(12,2),

    CONSTRAINT "item_stones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "item_diamonds" (
    "id" TEXT NOT NULL,
    "bill_item_id" TEXT NOT NULL,
    "name" TEXT,
    "clarity" TEXT,
    "color" TEXT,
    "cut" TEXT,
    "weight" DECIMAL(10,3),
    "quantity" INTEGER,
    "rate" DECIMAL(12,2),
    "price" DECIMAL(12,2),

    CONSTRAINT "item_diamonds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "item_beads" (
    "id" TEXT NOT NULL,
    "bill_item_id" TEXT NOT NULL,
    "weight" DECIMAL(10,3),
    "quantity" INTEGER,
    "price" DECIMAL(12,2),

    CONSTRAINT "item_beads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Worker" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "phone_number" TEXT NOT NULL,
    "worker_code" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Worker_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Category" (
    "id" SERIAL NOT NULL,
    "product_name" TEXT NOT NULL,
    "Abbreviation" TEXT NOT NULL,
    "product_code" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockItem" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "itemCode" TEXT NOT NULL,
    "metal" TEXT NOT NULL,
    "carat" TEXT,
    "purity" DOUBLE PRECISION,
    "categoryName" TEXT NOT NULL,
    "productCode" TEXT NOT NULL,
    "description" TEXT,
    "workerName" TEXT NOT NULL,
    "netWeight" DOUBLE PRECISION NOT NULL,
    "wastageGram" DOUBLE PRECISION NOT NULL,
    "wastagePercent" DOUBLE PRECISION NOT NULL,
    "making" DOUBLE PRECISION NOT NULL,
    "imageUrl" TEXT,

    CONSTRAINT "StockItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoneDetail" (
    "id" TEXT NOT NULL,
    "name" TEXT,
    "weight" DOUBLE PRECISION,
    "price" DOUBLE PRECISION,
    "squantity" INTEGER,
    "stockItemId" TEXT NOT NULL,

    CONSTRAINT "StoneDetail_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiamondDetail" (
    "id" TEXT NOT NULL,
    "name" TEXT,
    "weight" DOUBLE PRECISION,
    "color" TEXT,
    "cut" TEXT,
    "clarity" TEXT,
    "rate" DOUBLE PRECISION,
    "price" DOUBLE PRECISION,
    "dquantity" INTEGER,
    "stockItemId" TEXT NOT NULL,

    CONSTRAINT "DiamondDetail_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BeadDetail" (
    "id" TEXT NOT NULL,
    "weight" DOUBLE PRECISION,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "price" DOUBLE PRECISION,
    "stockItemId" TEXT NOT NULL,

    CONSTRAINT "BeadDetail_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Diamond" (
    "id" TEXT NOT NULL,
    "name" TEXT,

    CONSTRAINT "Diamond_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Stone" (
    "id" TEXT NOT NULL,
    "name" TEXT,

    CONSTRAINT "Stone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoice_counters" (
    "year" INTEGER NOT NULL,
    "last_number" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "invoice_counters_pkey" PRIMARY KEY ("year")
);

-- CreateIndex
CREATE UNIQUE INDEX "customers_phone_key" ON "customers"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "bills_print_operation_id_key" ON "bills"("print_operation_id");

-- CreateIndex
CREATE UNIQUE INDEX "item_beads_bill_item_id_key" ON "item_beads"("bill_item_id");

-- CreateIndex
CREATE UNIQUE INDEX "Worker_phone_number_key" ON "Worker"("phone_number");

-- CreateIndex
CREATE UNIQUE INDEX "Worker_worker_code_key" ON "Worker"("worker_code");

-- CreateIndex
CREATE UNIQUE INDEX "Category_product_name_key" ON "Category"("product_name");

-- CreateIndex
CREATE UNIQUE INDEX "Category_Abbreviation_key" ON "Category"("Abbreviation");

-- CreateIndex
CREATE UNIQUE INDEX "Category_product_code_key" ON "Category"("product_code");

-- CreateIndex
CREATE UNIQUE INDEX "StockItem_itemCode_key" ON "StockItem"("itemCode");

-- CreateIndex
CREATE UNIQUE INDEX "BeadDetail_stockItemId_key" ON "BeadDetail"("stockItemId");

-- AddForeignKey
ALTER TABLE "bills" ADD CONSTRAINT "bills_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bill_items" ADD CONSTRAINT "bill_items_bill_serial_number_fkey" FOREIGN KEY ("bill_serial_number") REFERENCES "bills"("bill_serial_number") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_stones" ADD CONSTRAINT "item_stones_bill_item_id_fkey" FOREIGN KEY ("bill_item_id") REFERENCES "bill_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_diamonds" ADD CONSTRAINT "item_diamonds_bill_item_id_fkey" FOREIGN KEY ("bill_item_id") REFERENCES "bill_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_beads" ADD CONSTRAINT "item_beads_bill_item_id_fkey" FOREIGN KEY ("bill_item_id") REFERENCES "bill_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoneDetail" ADD CONSTRAINT "StoneDetail_stockItemId_fkey" FOREIGN KEY ("stockItemId") REFERENCES "StockItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiamondDetail" ADD CONSTRAINT "DiamondDetail_stockItemId_fkey" FOREIGN KEY ("stockItemId") REFERENCES "StockItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BeadDetail" ADD CONSTRAINT "BeadDetail_stockItemId_fkey" FOREIGN KEY ("stockItemId") REFERENCES "StockItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
