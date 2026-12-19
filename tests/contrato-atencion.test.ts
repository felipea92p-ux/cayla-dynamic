// Qué cláusulas dependen del cargo y cuáles son de todos. Un cambio que se cuele al contrato de otro puesto, o que se
// pierda en el de tienda, se firma sin que nadie lo vea.
import { describe, expect, it } from "vitest";
import { esAtencionClienta, FUNCIONES_ATENCION } from "../apps/web/lib/admin/contrato-atencion";
import { construirContrato, type DatosContrato } from "../apps/web/lib/admin/contrato-texto";

const base: DatosContrato = {
  tipo: "nuevo", nombreDni: "Persona De Prueba", documento: "00000000", direccion: null, cargo: "Asesora de Tienda",
  email: null, genero: "femenino", sedeNombre: "Sede", sedeCodigo: "TRU", ciudad: "Trujillo", causaObjetivaTexto: "Causa.",
  funcionesTexto: FUNCIONES_ATENCION, practicanteModalidad: null, planCapacitacionTexto: "", horasSemanalesPactadas: null,
  rmvVigente: null, centroFormacionNombre: null, centroFormacionRuc: null, centroFormacionDomicilio: null,
  centroFormacionRepresentanteNombre: null, centroFormacionRepresentanteCargo: null, carreraEspecialidad: null,
  cicloAcademico: null, gradoTituloTexto: null, areaProyecto: "", objetivoFormativoGeneral: "", supervisorAsignado: "",
  fechaInicio: "2027-01-01", fechaFin: "2027-03-31", fechaIngresoOriginal: "2027-01-01", remuneracionMensual: 1500,
  cobraMovilidad: false, movilidadDiaria: null, bonoOnomastico: 0, ritVersion: "4.0", ritFecha: "10 de agosto de 2026",
  activosPrincipales: "", activosLibre: "", adendumTexto: "", firmanteNombre: "Representante", firmanteDni: "00000001",
  firmanteCargo: "Gerente",
};
const texto = (d: Partial<DatosContrato>) => construirContrato({ ...base, ...d }).replace(/\s+/g, " ");

describe("contrato de atención a la clienta", () => {
  it("reconoce el cargo", () => {
    expect(esAtencionClienta("Asesora de Tienda")).toBe(true);
    expect(esAtencionClienta("Atención al cliente")).toBe(true);
    expect(esAtencionClienta("Líder de equipo")).toBe(false);
  });

  it("suma almacén y no permite descuentos unilaterales", () => {
    const t = texto({});
    expect(t).toContain("VIGÉSIMA PRIMERA. SEGURIDAD Y SALUD");
    expect(t).toContain("quince (15) kilogramos");
    expect(t).toContain("no efectuará descuentos unilaterales");
    expect(t).toContain("fardos");
  });

  it("almacén va para quien lo mueve: atención y líderes, no un puesto de oficina", () => {
    expect(texto({ cargo: "Líder de equipo – Encargada de Tienda" })).toContain("quince (15) kilogramos");
    expect(texto({ cargo: "Encargada de comercio exterior" })).not.toContain("quince (15) kilogramos");
  });

  it.each(["Asesora de Tienda", "Líder de equipo", "Encargada de comercio exterior"])(
    "los faltantes y la imagen dicen lo mismo en todo cargo: %s",
    (cargo) => {
      const t = texto({ cargo });
      expect(t).toContain("no efectuará descuentos unilaterales");
      // El artículo 648 del Código Procesal Civil regula embargos: no fija un «30 %» para faltantes de caja.
      expect(t).not.toContain("artículo 648");
      expect(t).not.toContain("treinta por ciento (30%)");
      expect(t).toContain("autoriza de forma expresa a LA EMPRESA a tomar y usar su imagen y su voz");
      expect(t).toContain("son propiedad de LA EMPRESA");
      expect(t).toContain("sin plazo ni pago adicional");
      expect(t).toContain("puede retirar esta autorización por escrito en cualquier momento");
      expect(t).toContain("dentro de su jornada de trabajo");
      // La DÉCIMA SÉPTIMA enumera fines «exclusivos»: sin este, contradiría a la NOVENA.
      expect(t).toContain("(vi) el uso de su imagen y su voz, en los términos de la cláusula NOVENA");
    },
  );

  it("la imagen concuerda con el género", () => {
    expect(texto({})).toContain("como embajadora de la marca");
    expect(texto({ genero: "masculino" })).toContain("como embajador de la marca");
  });

  it("no contradice al Reglamento: cámaras, faltas graves, capacitación y turnos", () => {
    const t = texto({});
    expect(t).not.toContain("control operativo");
    expect(t).not.toContain("Abandono de puesto");
    expect(t).toContain("más de tres (3) días consecutivos");
    expect(t).toContain("la asistencia es voluntaria y esas horas se pagan conforme a ley");
    expect(t).toContain("no menor de siete (7) días calendario");
  });

  it("no afirma que se firmó el día en que empieza", () => {
    const t = texto({});
    expect(t).toContain("con vigencia desde el 1 de enero de 2027");
    expect(t).toContain("en la fecha en que cada una lo firma");
    expect(t).not.toContain("al 1 de enero de 2027, se celebra");
  });

  it("la caja y los muebles son compartidos; en custodia, solo lo entregado a la persona", () => {
    expect(texto({ activosPrincipales: "Caja registradora." })).toContain("Ninguno a la fecha de este documento");
    const t = texto({ activosPrincipales: "Caja registradora.", activosLibre: "Celular de la tienda" });
    expect(t).toContain("no los recibe en custodia individual");
    expect(t).toContain("Celular de la tienda");
    expect(t).not.toContain("Ninguno a la fecha");
  });

  it("el primer contrato de 3 meses avisa que se renueva antes de vencer", () => {
    const t = texto({});
    expect(t).toContain("debe firmarse antes de su vencimiento");
    expect(t.match(/su decisión de renovar o no/g)).toHaveLength(1);
  });

  it("la renovación cita el contrato que vence", () => {
    const t = texto({
      tipo: "renovacion", fechaInicio: "2027-04-01", fechaFin: "2027-09-30",
      contratoAnterior: { fecha: "2027-01-01", vence: "2027-03-31" },
    });
    expect(t).toContain("renueva el contrato de fecha 1 de enero de 2027");
    expect(t).toContain("31 de marzo de 2027");
  });

  it("el indefinido usa la indemnización de pequeña empresa", () => {
    const t = texto({ tipo: "indefinido" });
    expect(t).toContain("ciento veinte (120) remuneraciones diarias");
    expect(t).not.toContain("artículo 38 del TUO");
    expect(texto({ tipo: "indefinido", cargo: "Líder de equipo" })).toContain("artículo 38 del TUO");
  });
});
