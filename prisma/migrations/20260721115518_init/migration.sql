-- CreateEnum
CREATE TYPE "verification_status" AS ENUM ('verified', 'unverified', 'unknown');

-- CreateEnum
CREATE TYPE "scan_status" AS ENUM ('queued', 'analyzing', 'completed', 'failed');

-- CreateEnum
CREATE TYPE "verdict" AS ENUM ('SAFE_TO_PROCEED', 'PROCEED_WITH_CAUTION', 'DO_NOT_INTERACT');

-- CreateTable
CREATE TABLE "contracts" (
    "id" TEXT NOT NULL,
    "chain_id" INTEGER NOT NULL,
    "address" TEXT NOT NULL,
    "verification_status" "verification_status" NOT NULL DEFAULT 'unknown',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "contracts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "smart_contract_scans" (
    "id" TEXT NOT NULL,
    "contract_id" TEXT NOT NULL,
    "chain_id" INTEGER NOT NULL,
    "status" "scan_status" NOT NULL DEFAULT 'queued',
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),
    "error_message" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "smart_contract_scans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "static_analysis_results" (
    "id" TEXT NOT NULL,
    "scan_id" TEXT NOT NULL,
    "has_bytecode" BOOLEAN NOT NULL,
    "has_selfdestruct" BOOLEAN NOT NULL,
    "has_delegatecall" BOOLEAN NOT NULL,
    "owner_address" TEXT,
    "detector_version" TEXT NOT NULL DEFAULT 'v0.1-heuristic',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "static_analysis_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "decision_results" (
    "id" TEXT NOT NULL,
    "scan_id" TEXT NOT NULL,
    "verdict" "verdict" NOT NULL,
    "reasoning_summary" TEXT NOT NULL,
    "decision_engine_version" TEXT NOT NULL DEFAULT 'v0.1-reduced',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "decision_results_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "contracts_chain_id_address_key" ON "contracts"("chain_id", "address");

-- CreateIndex
CREATE INDEX "smart_contract_scans_contract_id_idx" ON "smart_contract_scans"("contract_id");

-- CreateIndex
CREATE UNIQUE INDEX "static_analysis_results_scan_id_key" ON "static_analysis_results"("scan_id");

-- CreateIndex
CREATE UNIQUE INDEX "decision_results_scan_id_key" ON "decision_results"("scan_id");

-- AddForeignKey
ALTER TABLE "smart_contract_scans" ADD CONSTRAINT "smart_contract_scans_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "contracts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "static_analysis_results" ADD CONSTRAINT "static_analysis_results_scan_id_fkey" FOREIGN KEY ("scan_id") REFERENCES "smart_contract_scans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "decision_results" ADD CONSTRAINT "decision_results_scan_id_fkey" FOREIGN KEY ("scan_id") REFERENCES "smart_contract_scans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
