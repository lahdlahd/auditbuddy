-- CreateEnum
CREATE TYPE "receipt_status" AS ENUM ('pending', 'anchored', 'failed');

-- CreateTable
CREATE TABLE "audit_receipts" (
    "id" TEXT NOT NULL,
    "scan_id" TEXT NOT NULL,
    "decision_hash" TEXT NOT NULL,
    "evidence_hash" TEXT NOT NULL,
    "receipt_hash" TEXT NOT NULL,
    "transaction_hash" TEXT,
    "status" "receipt_status" NOT NULL DEFAULT 'pending',
    "error_message" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_receipts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "audit_receipts_scan_id_key" ON "audit_receipts"("scan_id");

-- CreateIndex
CREATE UNIQUE INDEX "audit_receipts_receipt_hash_key" ON "audit_receipts"("receipt_hash");

-- AddForeignKey
ALTER TABLE "audit_receipts" ADD CONSTRAINT "audit_receipts_scan_id_fkey" FOREIGN KEY ("scan_id") REFERENCES "smart_contract_scans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
