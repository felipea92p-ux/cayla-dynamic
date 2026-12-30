// Los escenarios: lo que NO se ve al cargar una ruta —un modal abierto, el cajón del celular, el buscador— y que hay que medir igual. Un
// escenario es `{ id, ruta, nombre, preparar(pagina), cuentas?, abre?, limpiar?, ancho?, soloPorId? }`:
//   · `ruta`      la pantalla donde ocurre.
//   · `cuentas`   las claves de `tema/cuentas.mjs` que lo ven (sin esto, todas las que entren a esa ruta).
//   · `preparar`  recibe la página YA cargada y hace los clics. Si necesita un registro, llega a él con clics, no con un id escrito a mano.
//   · `abre`      el selector de lo que el escenario DEBE dejar abierto. La CLI lo exige: un escenario que «pasa» sin haber abierto nada mide la
//                 pantalla de siempre y da una falsa tranquilidad.
//   · `limpiar`   deshace lo que cambió FUERA de la página (la red del contexto): el contexto se comparte con los escenarios que siguen.
//   · `ancho`     «escritorio» o «celular» (menos de 700 px): el escenario solo existe en ese tamaño.
//   · `soloPorId` no entra en `--escenarios`; solo se corre pidiéndolo con `--escenario <id>`.
//
// Empieza con pocos y reales: cada obra agrega los de lo que toca.

import { abrirPantalla } from "../motor/pagina.mjs";

const esperar = (pagina, ms = 500) => pagina.waitForTimeout(ms);
const clicEnBoton = (nombre) => async (pagina) => {
  await pagina.getByRole("button", { name: nombre, exact: true }).first().click();
  await esperar(pagina);
};

export const ESCENARIOS = [
  {
    id: "panel.buscador",
    ruta: "/admin/dashboard",
    nombre: "El buscador abierto",
    preparar: clicEnBoton("Buscar"),
    abre: '[role="dialog"][aria-label="Buscar en Dynamic"]',
  },
  {
    id: "panel.atajos",
    ruta: "/admin/dashboard",
    ancho: "escritorio",
    nombre: "Los atajos de teclado abiertos",
    // Con la tecla y no con el botón: con el vidrio encendido la cabecera es otra y no trae el botón, y el escenario fallaba en cada corrida
    // (2026-11-09). «?» abre la misma ventana con y sin vidrio (components/atajos-teclado.tsx).
    preparar: async (pagina) => {
      await pagina.keyboard.press("?");
      await esperar(pagina);
    },
    abre: '[role="dialog"][aria-label="Atajos de teclado"]',
  },
  {
    id: "panel.cajon-celular",
    ruta: "/admin/dashboard",
    ancho: "celular",
    nombre: "El menú del celular abierto",
    preparar: clicEnBoton("Abrir menú"),
    abre: '[role="dialog"]',
  },
  {
    id: "lo-mio.guia",
    ruta: "/mio",
    nombre: "El recorrido guiado de Lo mío abierto",
    async preparar(pagina) {
      await pagina.getByText("Ver guía de esta pantalla", { exact: true }).first().click();
      await esperar(pagina, 800);
    },
    abre: ".driver-popover",
  },
  // El formulario de «Mi disponibilidad», una parte a la vez (así se ve en el celular). Sin nada aprobado ni mandado se abre con «Registrar un límite».
  ...["Semana", "Fechas", "Enviar"].map((parte) => ({
    id: `lo-mio.disponibilidad-${parte.toLowerCase()}`,
    ruta: "/mio",
    cuentas: ["integrante"],
    ancho: "celular",
    nombre: `El formulario de Mi disponibilidad, en «${parte}»`,
    async preparar(pagina) {
      await abrirPantalla(pagina, new URL("/mio?tab=disponibilidad", pagina.url()).href, { esperaMs: 500 });
      const editor = pagina.locator('[data-tour="mio-disponibilidad-editor"]');
      if (!(await editor.isVisible())) await pagina.locator('[data-tour="mio-disponibilidad-seccion"]').getByRole("button", { name: /^(Cambiar|Registrar un límite)/ }).first().click();
      await editor.getByRole("navigation").getByRole("button", { name: new RegExp(`^${parte}`) }).click();
      await esperar(pagina);
    },
    abre: `[data-tour="mio-disponibilidad-editor"] nav button[aria-current="page"]:has-text("${parte}")`,
  })),
  // El caso que DEBE fallar. Un freno se prueba con algo que debe bloquear: esto pinta, solo en el navegador de la corrida, un texto ilegible, una
  // mancha blanca y un velo que aclara, junto a tres cosas claras a propósito que NO deben contar. Si `--escenario prueba.debe-fallar` sale en
  // verde, el medidor está roto. Lo que espera, exacto, está en `tema/autoprueba.mjs`.
  {
    id: "prueba.debe-fallar",
    ruta: "/admin/dashboard",
    cuentas: ["admin"],
    soloPorId: true,
    nombre: "Defectos pintados a propósito: esto tiene que fallar",
    abre: "#prueba-debe-fallar",
    async preparar(pagina) {
      await pagina.evaluate(() => {
        const caja = document.createElement("div");
        caja.id = "prueba-debe-fallar";
        caja.innerHTML = `
          <p style="color:#9a9a9a;background:#a8a8a8;padding:8px">Texto que no se lee</p>
          <div style="background:#fff;width:400px;height:200px"></div>
          <div class="hoja"><div style="background:#fff;width:400px;height:200px"></div></div>
          <div class="firma-tinta" style="background:#fff;width:400px;height:200px"></div>
          <div style="background:var(--color-crema-fija);width:400px;height:200px"></div>
          <div style="position:fixed;inset:0;background:rgba(255,255,255,.4);pointer-events:none"></div>`;
        document.body.appendChild(caja);
      });
    },
  },
];

export const escenariosDe = (ruta, cuentaClave, celular = false) =>
  ESCENARIOS.filter((e) => e.ruta === ruta && (!e.cuentas || e.cuentas.includes(cuentaClave)) && (!e.ancho || (e.ancho === "celular") === celular));
