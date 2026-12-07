-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('USER', 'ADMIN');

-- CreateEnum
CREATE TYPE "NormalConvention" AS ENUM ('OPENGL', 'DIRECTX');

-- CreateEnum
CREATE TYPE "RuleDomain" AS ENUM ('SYSTEM', 'GEOMETRY', 'SCALE', 'UV', 'MATERIAL', 'RIGGING', 'DECISION');

-- CreateEnum
CREATE TYPE "SeverityLevel" AS ENUM ('INFO', 'WARNING', 'CRITICAL');

-- CreateEnum
CREATE TYPE "FileFormat" AS ENUM ('GLB', 'GLTF', 'FBX', 'OBJ');

-- CreateEnum
CREATE TYPE "ValidationStatus" AS ENUM ('PASS', 'WARNING', 'FAIL');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "email" VARCHAR(150) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'USER',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "software_profiles" (
    "id" UUID NOT NULL,
    "code" VARCHAR(40) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "source_software" VARCHAR(50) NOT NULL,
    "target_software" VARCHAR(50) NOT NULL,
    "unit_scale" DOUBLE PRECISION NOT NULL,
    "up_axis" VARCHAR(10) NOT NULL,
    "handedness" VARCHAR(20) NOT NULL,
    "normal_convention" "NormalConvention" NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "software_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "validation_rules" (
    "id" UUID NOT NULL,
    "profile_id" UUID,
    "updated_by" UUID,
    "rule_code" VARCHAR(30) NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "domain" "RuleDomain" NOT NULL,
    "tier" INTEGER NOT NULL DEFAULT 1,
    "severity" "SeverityLevel" NOT NULL,
    "salience" INTEGER NOT NULL,
    "conditions_json" JSONB NOT NULL,
    "actions_json" JSONB NOT NULL,
    "recommendation" TEXT NOT NULL,
    "visual_marker" VARCHAR(60),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "validation_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "validation_sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "profile_id" UUID NOT NULL,
    "file_name" VARCHAR(255) NOT NULL,
    "file_format" "FileFormat" NOT NULL,
    "file_size_mb" DOUBLE PRECISION NOT NULL,
    "triangle_count" INTEGER NOT NULL,
    "fast_mode" BOOLEAN NOT NULL DEFAULT false,
    "overall_status" "ValidationStatus" NOT NULL,
    "processing_ms" INTEGER NOT NULL,
    "metrics_json" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "validation_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "validation_defects" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "rule_id" UUID NOT NULL,
    "domain" "RuleDomain" NOT NULL,
    "severity" "SeverityLevel" NOT NULL,
    "message" TEXT NOT NULL,
    "fix_steps" TEXT NOT NULL,
    "visual_marker_json" JSONB,

    CONSTRAINT "validation_defects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inference_trace_logs" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "rule_id" UUID NOT NULL,
    "cycle_step" INTEGER NOT NULL,
    "conflict_set_json" JSONB NOT NULL,
    "salience_used" INTEGER NOT NULL,
    "specificity_used" INTEGER NOT NULL,
    "derived_fact" VARCHAR(120) NOT NULL,
    "executed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inference_trace_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "software_profiles_code_key" ON "software_profiles"("code");

-- CreateIndex
CREATE UNIQUE INDEX "validation_rules_rule_code_key" ON "validation_rules"("rule_code");

-- CreateIndex
CREATE INDEX "validation_rules_profile_id_is_active_idx" ON "validation_rules"("profile_id", "is_active");

-- CreateIndex
CREATE INDEX "validation_rules_domain_salience_idx" ON "validation_rules"("domain", "salience");

-- CreateIndex
CREATE INDEX "validation_sessions_profile_id_created_at_idx" ON "validation_sessions"("profile_id", "created_at");

-- CreateIndex
CREATE INDEX "validation_defects_session_id_idx" ON "validation_defects"("session_id");

-- CreateIndex
CREATE INDEX "inference_trace_logs_session_id_cycle_step_idx" ON "inference_trace_logs"("session_id", "cycle_step");

-- AddForeignKey
ALTER TABLE "validation_rules" ADD CONSTRAINT "validation_rules_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "software_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "validation_rules" ADD CONSTRAINT "validation_rules_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "validation_sessions" ADD CONSTRAINT "validation_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "validation_sessions" ADD CONSTRAINT "validation_sessions_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "software_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "validation_defects" ADD CONSTRAINT "validation_defects_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "validation_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "validation_defects" ADD CONSTRAINT "validation_defects_rule_id_fkey" FOREIGN KEY ("rule_id") REFERENCES "validation_rules"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inference_trace_logs" ADD CONSTRAINT "inference_trace_logs_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "validation_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inference_trace_logs" ADD CONSTRAINT "inference_trace_logs_rule_id_fkey" FOREIGN KEY ("rule_id") REFERENCES "validation_rules"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
