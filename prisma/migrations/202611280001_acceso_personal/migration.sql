-- Solicitudes de acceso del personal: quedan pendientes hasta que un administrador las aprueba.
CREATE TYPE "estado_acceso" AS ENUM ('aprobado', 'pendiente', 'rechazado');

ALTER TABLE "usuarios"
  ADD COLUMN "estado_acceso" "estado_acceso" NOT NULL DEFAULT 'aprobado',
  ADD COLUMN "rol_solicitado" "rol_usuario",
  ADD COLUMN "solicitado_en" TIMESTAMPTZ;

