-- Campus: evaluaciones, juegos, avisos y asistencia, y banco por institucion.
--
-- Solo agrega tablas y una columna con valor por defecto: el servicio que este
-- en marcha sigue funcionando mientras se despliega el nuevo. El banco que ya
-- existe (admision UNSA) queda para quienes ya lo usaban: CUMBRE y Bryce.

-- AlterTable
ALTER TABLE "practica_asignaturas" ADD COLUMN "instituciones" TEXT[] DEFAULT ARRAY['cumbre', 'bryce']::TEXT[];

-- CreateTable
CREATE TABLE "campus_evaluaciones" (
    "id" TEXT NOT NULL,
    "tenant" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "classroomId" TEXT NOT NULL,
    "creadoPor" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "instrucciones" TEXT,
    "preguntas" JSONB NOT NULL,
    "duracionMin" INTEGER,
    "intentosMax" INTEGER NOT NULL DEFAULT 1,
    "abreEn" TIMESTAMP(3),
    "cierraEn" TIMESTAMP(3),
    "estado" TEXT NOT NULL DEFAULT 'borrador',

    CONSTRAINT "campus_evaluaciones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campus_entregas" (
    "id" TEXT NOT NULL,
    "tenant" TEXT NOT NULL,
    "evaluacionId" TEXT NOT NULL,
    "alumnoId" TEXT NOT NULL,
    "intento" INTEGER NOT NULL,
    "iniciadaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "venceEn" TIMESTAMP(3),
    "entregadaEn" TIMESTAMP(3),
    "respuestas" JSONB NOT NULL DEFAULT '{}',
    "aciertos" INTEGER,
    "total" INTEGER,

    CONSTRAINT "campus_entregas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campus_partidas" (
    "id" TEXT NOT NULL,
    "tenant" TEXT NOT NULL,
    "alumnoId" TEXT NOT NULL,
    "creadaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "juego" TEXT NOT NULL,
    "nivel" INTEGER NOT NULL,
    "estrellas" INTEGER NOT NULL,
    "duracionSeg" INTEGER NOT NULL,
    "guardado" JSONB,

    CONSTRAINT "campus_partidas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campus_avisos" (
    "id" TEXT NOT NULL,
    "tenant" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "classroomId" TEXT NOT NULL,
    "creadoPor" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "texto" TEXT NOT NULL,

    CONSTRAINT "campus_avisos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campus_asistencia" (
    "id" TEXT NOT NULL,
    "tenant" TEXT NOT NULL,
    "classroomId" TEXT NOT NULL,
    "perfilId" TEXT NOT NULL,
    "fecha" TEXT NOT NULL,
    "estado" TEXT NOT NULL,

    CONSTRAINT "campus_asistencia_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "campus_evaluaciones_tenant_classroomId_estado_idx" ON "campus_evaluaciones"("tenant", "classroomId", "estado");

-- CreateIndex
CREATE INDEX "campus_entregas_tenant_alumnoId_idx" ON "campus_entregas"("tenant", "alumnoId");

-- CreateIndex
CREATE UNIQUE INDEX "campus_entregas_evaluacionId_alumnoId_intento_key" ON "campus_entregas"("evaluacionId", "alumnoId", "intento");

-- CreateIndex
CREATE INDEX "campus_partidas_tenant_alumnoId_creadaEn_idx" ON "campus_partidas"("tenant", "alumnoId", "creadaEn");

-- CreateIndex
CREATE INDEX "campus_avisos_tenant_classroomId_createdAt_idx" ON "campus_avisos"("tenant", "classroomId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "campus_asistencia_classroomId_perfilId_fecha_key" ON "campus_asistencia"("classroomId", "perfilId", "fecha");

-- AddForeignKey
ALTER TABLE "campus_evaluaciones" ADD CONSTRAINT "campus_evaluaciones_classroomId_fkey" FOREIGN KEY ("classroomId") REFERENCES "classrooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campus_entregas" ADD CONSTRAINT "campus_entregas_evaluacionId_fkey" FOREIGN KEY ("evaluacionId") REFERENCES "campus_evaluaciones"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campus_avisos" ADD CONSTRAINT "campus_avisos_classroomId_fkey" FOREIGN KEY ("classroomId") REFERENCES "classrooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campus_asistencia" ADD CONSTRAINT "campus_asistencia_classroomId_fkey" FOREIGN KEY ("classroomId") REFERENCES "classrooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
