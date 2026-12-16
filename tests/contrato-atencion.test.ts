// El contrato de atención a la clienta: sus cláusulas entran SOLO para ese cargo. Un cambio que se cuele al
// contrato de otro puesto, o que se pierda en el de tienda, se firma sin que nadie lo vea.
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

  it("suma almacén, sin descuentos unilaterales e imagen publicitaria aparte", () => {
    const t = texto({});
    expect(t).toContain("VIGÉSIMA PRIMERA. SEGURIDAD Y SALUD");
    expect(t).toContain("quince (15) kilogramos");
    expect(t).toContain("no efectuará descuentos unilaterales");
    expect(t).toContain("autorización escrita aparte");
    expect(t).toContain("fardos");
  });

  it("otro cargo sale como siempre", () => {
    const t = texto({ cargo: "Líder de equipo", funcionesTexto: "Liderar" });
    expect(t).not.toContain("quince (15) kilogramos");
    expect(t).toContain("artículo 648 del Código Procesal Civil");
    expect(t).toContain("sin compensación adicional");
  });

  it("el primer contrato de 3 meses avisa que se renueva antes de vencer", () => {
    expect(texto({})).toContain("antes de esa fecha, su decisión de renovar o no");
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
