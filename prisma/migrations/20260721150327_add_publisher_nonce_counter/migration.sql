-- CreateTable
CREATE TABLE "publisher_nonce_counters" (
    "chain_id" INTEGER NOT NULL,
    "next_nonce" INTEGER NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "publisher_nonce_counters_pkey" PRIMARY KEY ("chain_id")
);
