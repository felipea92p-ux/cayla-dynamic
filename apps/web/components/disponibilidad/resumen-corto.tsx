import { cx } from "@/components/ui/cx";
import { resumenCorto, type Excepcion, type SemanaTipo } from "@/lib/disponibilidad";
import type { Quien } from "./barra-del-dia";

/** Lo marcado, para leer de un vistazo. `enUna`: todo en una línea que se corta si no entra (la tarjeta cerrada de la líder). */
export function ResumenCorto({ semana, excepciones, quien, enUna = false }: { semana: SemanaTipo; excepciones: Excepcion[]; quien: Quien; enUna?: boolean }) {
  return (
    <span className={cx("block", enUna && "truncate")}>
      {resumenCorto(semana, excepciones, quien).map(({ verbo, partes }, i) => (
        <span key={verbo} className={enUna ? undefined : "block"}>
          {enUna && i > 0 && ". "}
          <b className="font-medium">{verbo}</b>{" "}
          {/* Cada parte baja entera al renglón siguiente: «14:30–» en uno y «18:00» en el otro se lee mal. */}
          {partes.map((p, j) => <span key={p} className={enUna ? undefined : "inline-block whitespace-pre-wrap"}>{p}{j < partes.length - 1 && ", "}</span>)}
        </span>
      ))}
    </span>
  );
}
