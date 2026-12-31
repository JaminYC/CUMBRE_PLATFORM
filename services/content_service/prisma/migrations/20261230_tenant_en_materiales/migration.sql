-- Los materiales, modulos y evaluaciones de un docente, y los intentos de sus
-- alumnos, quedan con su institucion. El temario, las lecciones y el grafo
-- siguen siendo un catalogo comun a todas.
ALTER TABLE "teaching_materials" ADD COLUMN "tenant" TEXT NOT NULL DEFAULT 'cumbre';
ALTER TABLE "teaching_modules" ADD COLUMN "tenant" TEXT NOT NULL DEFAULT 'cumbre';
ALTER TABLE "teaching_quizzes" ADD COLUMN "tenant" TEXT NOT NULL DEFAULT 'cumbre';
ALTER TABLE "student_attempts" ADD COLUMN "tenant" TEXT NOT NULL DEFAULT 'cumbre';

-- auth_users es de otro servicio y podria no estar en esta base (desarrollo).
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'auth_users' AND column_name = 'tenant'
  ) THEN
    UPDATE "teaching_materials" t SET "tenant" = u."tenant" FROM "auth_users" u WHERE u."id" = t."teacherId";
    UPDATE "teaching_modules" t SET "tenant" = u."tenant" FROM "auth_users" u WHERE u."id" = t."teacherId";
    UPDATE "teaching_quizzes" t SET "tenant" = u."tenant" FROM "auth_users" u WHERE u."id" = t."teacherId";
    UPDATE "student_attempts" t SET "tenant" = u."tenant" FROM "auth_users" u WHERE u."id" = t."studentId";
  END IF;
END $$;

CREATE INDEX "teaching_materials_tenant_teacherId_idx" ON "teaching_materials"("tenant", "teacherId");
CREATE INDEX "teaching_modules_tenant_teacherId_idx" ON "teaching_modules"("tenant", "teacherId");
CREATE INDEX "teaching_quizzes_tenant_teacherId_idx" ON "teaching_quizzes"("tenant", "teacherId");
CREATE INDEX "student_attempts_tenant_studentId_idx" ON "student_attempts"("tenant", "studentId");
