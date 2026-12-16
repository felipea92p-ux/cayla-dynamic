// El contrato de quien atiende a la clienta (y apoya almacén): lo que ese perfil cambia frente al molde común.
//
// Las cláusulas de acá aplican SOLO a ese cargo; el resto sale como siempre. El sustento y las dudas que quedan
// (falta la revisión de un laboralista) están en docs/superpowers/specs/2026-12-16-renovacion-automatica-de-contratos-design.md.

/** ¿El cargo es de atención a la clienta? Se decide por el texto del cargo, que es lo único que la ficha guarda. */
export function esAtencionClienta(cargo: string): boolean {
  return /atenci[oó]n a(l| la) client|asesora? de (tienda|ventas|moda)|vendedor/i.test(cargo);
}

/** Anexo I por defecto. Las líneas que terminan en «:» son encabezados; la numeración la pone el documento. */
export const FUNCIONES_ATENCION = `Atención a la clienta:
Recibir, saludar y asesorar a cada clienta sobre modelos, tallas, colores, combinaciones y disponibilidad, según el estándar de CAYLA.
Atender el probador y devolver a su lugar las prendas probadas.
Acompañar a la clienta de principio a fin, incluida la posventa: cambios, devoluciones y apartados.
Registrar los pedidos que no se pudieron atender y reportar las sugerencias o reclamos.
Cuidar los datos personales de las clientas y usarlos solo para fines autorizados.
Cobro y caja:
Cobrar y registrar cada venta en el sistema y entregar el comprobante.
Abrir, cuadrar y cerrar caja cuando se le asigne, siguiendo el procedimiento.
Reportar el mismo día cualquier diferencia de caja o incidencia de cobro.
Contribuir a las metas de venta y de servicio que se le comuniquen.
Orden, limpieza y presentación de la tienda:
Abrir y cerrar la tienda según el procedimiento de la sede.
Acomodar, doblar, colgar y ordenar las prendas por categoría, color y talla.
Limpiar el piso de venta, probadores, mostrador y almacén (limpieza ligera de la jornada; no incluye productos químicos peligrosos ni trabajos en altura).
Apoyar el visual de la tienda: vitrina, maniquíes, mesas y exhibición, según los lineamientos de la marca.
Almacén y recepción de mercadería:
Recibir los fardos y envíos, revisar el estado del empaque, contar las prendas y cotejarlas con el envío registrado en el sistema.
Reportar el mismo día faltantes, sobrantes, prendas dañadas o diferencias.
Registrar en el sistema los productos y variantes (modelo, color y talla) que se le asignen.
Etiquetar las prendas con su precio y rotular anaqueles y ubicaciones.
Clasificar y ordenar la mercadería en el almacén, reponer y bajar prendas al piso de venta.
Participar en conteos, inventarios y preparación de traslados entre sedes.
Funciones adicionales:
Apoyar en campañas, liquidaciones, ferias y sesiones de contenido de la marca.
Acompañar a las nuevas integrantes y enseñarles el procedimiento, cuando corresponda a su categoría.
Completar las capacitaciones que se le asignen.
Custodiar los bienes, equipos y mercadería a su cargo y reportar cualquier incidencia o riesgo.
Cumplir las normas de seguridad y salud en el trabajo y el Reglamento Interno de Trabajo.
Realizar otras tareas compatibles con su cargo y categoría que le encargue su líder de equipo.`;
