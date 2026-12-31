-- Cada aula, ficha de alumno y sesion de aprendizaje queda con su institucion.
--
-- Hasta ahora solo la tenian las cuentas: con dos academias en la misma base,
-- el docente de una podia abrir el aula de la otra y encontrar a sus alumnos.
--
-- Solo agrega columnas con valor por defecto: el servicio que este en marcha
-- sigue funcionando mientras se despliega el nuevo.
ALTER TABLE "classrooms" ADD COLUMN "tenant" TEXT NOT NULL DEFAULT 'cumbre';
ALTER TABLE "classroom_student_profiles" ADD COLUMN "tenant" TEXT NOT NULL DEFAULT 'cumbre';
ALTER TABLE "learning_sessions" ADD COLUMN "tenant" TEXT NOT NULL DEFAULT 'cumbre';

-- Lo que ya existe toma la institucion de su dueno. auth_users es de otro
-- servicio y podria no estar en esta base (desarrollo), de ahi la condicion.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'auth_users' AND column_name = 'tenant'
  ) THEN
    UPDATE "classrooms" c SET "tenant" = u."tenant"
      FROM "auth_users" u WHERE u."id" = c."teacherId";
    UPDATE "learning_sessions" s SET "tenant" = u."tenant"
      FROM "auth_users" u WHERE u."id" = s."learnerUserId";
    -- Primero por el aula: los alumnos importados nacian con cuenta en
    -- "cumbre" aunque su docente fuera de otra institucion.
    UPDATE "classroom_student_profiles" p SET "tenant" = u."tenant"
      FROM "auth_users" u WHERE u."id" = p."linkedUserId";
    UPDATE "classroom_student_profiles" p SET "tenant" = c."tenant"
      FROM "student_enrollments" e JOIN "classrooms" c ON c."id" = e."classroomId"
      WHERE e."studentId" = p."id" AND p."createdByTeacher" AND p."tenant" = 'cumbre';
    UPDATE "auth_users" u SET "tenant" = p."tenant"
      FROM "classroom_student_profiles" p
      WHERE p."linkedUserId" = u."id" AND p."createdByTeacher"
        AND u."tenant" = 'cumbre' AND p."tenant" <> 'cumbre' AND u."primaryRole" = 'student';
    UPDATE "learning_sessions" s SET "tenant" = u."tenant"
      FROM "auth_users" u WHERE u."id" = s."learnerUserId" AND s."tenant" <> u."tenant";
  END IF;
END $$;

CREATE INDEX "classrooms_tenant_teacherId_idx" ON "classrooms"("tenant", "teacherId");
CREATE INDEX "classroom_student_profiles_tenant_email_idx" ON "classroom_student_profiles"("tenant", "email");
CREATE INDEX "learning_sessions_tenant_learnerUserId_idx" ON "learning_sessions"("tenant", "learnerUserId");
