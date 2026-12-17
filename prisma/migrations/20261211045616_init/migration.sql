-- CreateEnum
CREATE TYPE "AttributeCategory" AS ENUM ('SKIN_TONE', 'EYE_COLOR', 'HAIR_STYLE', 'HAIR_COLOR', 'SKIN_THEME');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDIENTE', 'PAGADO', 'RECHAZADO', 'EXPIRADO');

-- CreateEnum
CREATE TYPE "ProductionStatus" AS ENUM ('ESPERANDO_PAGO', 'PENDIENTE_MATRIZ', 'EN_BORDADO', 'CONTROL_CALIDAD', 'EMPACADO', 'ENVIADO', 'CANCELADO');

-- CreateTable
CREATE TABLE "garment_models" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "base_price" DECIMAL(10,2) NOT NULL,
    "fabric_spec" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "is_mvp" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "embroidery_zone_mm" JSONB NOT NULL,

    CONSTRAINT "garment_models_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "garment_skus" (
    "id" UUID NOT NULL,
    "model_id" UUID NOT NULL,
    "sku_code" VARCHAR(40) NOT NULL,
    "color_code" TEXT NOT NULL,
    "color_name" TEXT NOT NULL,
    "color_hex" VARCHAR(7) NOT NULL,
    "size" TEXT NOT NULL,
    "stock_qty" INTEGER NOT NULL,
    "reserved_qty" INTEGER NOT NULL DEFAULT 0,
    "mockup_base_url" TEXT NOT NULL,

    CONSTRAINT "garment_skus_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "avatar_attributes" (
    "id" UUID NOT NULL,
    "category" "AttributeCategory" NOT NULL,
    "code" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "group" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "rules_json" JSONB NOT NULL DEFAULT '{}',
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "avatar_attributes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "avatar_layer_assets" (
    "id" UUID NOT NULL,
    "z_index" INTEGER NOT NULL,
    "layer_type" TEXT NOT NULL,
    "asset_key" TEXT NOT NULL,
    "attribute_ref_json" JSONB NOT NULL,
    "asset_url" TEXT NOT NULL,
    "embroidery_file_url" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "avatar_layer_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "thread_mappings" (
    "id" UUID NOT NULL,
    "thread_id" TEXT NOT NULL,
    "web_hex" VARCHAR(7) NOT NULL,
    "brand" TEXT NOT NULL,
    "thread_code" TEXT NOT NULL,
    "thread_name" TEXT NOT NULL,

    CONSTRAINT "thread_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" UUID NOT NULL,
    "order_number" SERIAL NOT NULL,
    "customer_email" TEXT NOT NULL,
    "customer_name" TEXT NOT NULL,
    "shipping_address" JSONB NOT NULL,
    "is_gift" BOOLEAN NOT NULL DEFAULT false,
    "gift_message" TEXT,
    "hide_prices" BOOLEAN NOT NULL DEFAULT false,
    "subtotal_amount" DECIMAL(10,2) NOT NULL,
    "shipping_amount" DECIMAL(10,2) NOT NULL,
    "total_amount" DECIMAL(10,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'PEN',
    "payment_status" "PaymentStatus" NOT NULL DEFAULT 'PENDIENTE',
    "production_status" "ProductionStatus" NOT NULL DEFAULT 'ESPERANDO_PAGO',
    "payment_session_id" TEXT NOT NULL,
    "reservation_expires_at" TIMESTAMP(3) NOT NULL,
    "paid_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_items" (
    "id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "garment_sku_id" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unit_price" DECIMAL(10,2) NOT NULL,
    "price_breakdown" JSONB NOT NULL,
    "avatar_recipe" JSONB NOT NULL,
    "rendered_preview_url" TEXT,
    "manufacturing_spec_url" TEXT,
    "manufacturing_spec" JSONB,
    "recipe_frozen_at" TIMESTAMP(3),

    CONSTRAINT "order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_status_events" (
    "id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "from_status" "ProductionStatus",
    "to_status" "ProductionStatus" NOT NULL,
    "note" TEXT,
    "actor" TEXT NOT NULL DEFAULT 'system',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_status_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_events" (
    "id" UUID NOT NULL,
    "event_id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "received_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "channel" TEXT NOT NULL DEFAULT 'EMAIL',
    "recipient" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "garment_models_slug_key" ON "garment_models"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "garment_skus_sku_code_key" ON "garment_skus"("sku_code");

-- CreateIndex
CREATE UNIQUE INDEX "avatar_attributes_code_key" ON "avatar_attributes"("code");

-- CreateIndex
CREATE UNIQUE INDEX "avatar_layer_assets_asset_key_key" ON "avatar_layer_assets"("asset_key");

-- CreateIndex
CREATE INDEX "avatar_layer_assets_layer_type_idx" ON "avatar_layer_assets"("layer_type");

-- CreateIndex
CREATE UNIQUE INDEX "thread_mappings_thread_id_key" ON "thread_mappings"("thread_id");

-- CreateIndex
CREATE UNIQUE INDEX "orders_order_number_key" ON "orders"("order_number");

-- CreateIndex
CREATE UNIQUE INDEX "orders_payment_session_id_key" ON "orders"("payment_session_id");

-- CreateIndex
CREATE INDEX "orders_production_status_idx" ON "orders"("production_status");

-- CreateIndex
CREATE UNIQUE INDEX "payment_events_event_id_key" ON "payment_events"("event_id");

-- AddForeignKey
ALTER TABLE "garment_skus" ADD CONSTRAINT "garment_skus_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "garment_models"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_garment_sku_id_fkey" FOREIGN KEY ("garment_sku_id") REFERENCES "garment_skus"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_status_events" ADD CONSTRAINT "order_status_events_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
