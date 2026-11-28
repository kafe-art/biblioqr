-- BiblioQR solo presta libros físicos: se cierran los préstamos de e-book activos
-- (detalles sin ejemplar) y todos los títulos pasan a formato físico.
UPDATE "reserva_detalle"
SET "estado" = 'returned', "fecha_devolucion" = now()
WHERE "ejemplar_id" IS NULL AND "estado" = 'collected' AND "fecha_devolucion" IS NULL;

UPDATE "libros" SET "formato" = 'fisico' WHERE "formato" <> 'fisico';
