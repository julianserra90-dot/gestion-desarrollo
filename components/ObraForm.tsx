import Link from "next/link";
import InputMonto from "@/components/InputMonto";
import { PORCENTAJES_INICIALES, porcentajesDeLaObra, TIPOS_DE_SUPERFICIE } from "@/lib/planta-superficies";
import { superficiesDesdePlantas } from "@/lib/superficies";
import SociosEditor, {
  type Empresa,
  type SocioInicial,
} from "@/components/SociosEditor";

type Obra = {
  id: string;
  slug: string;
  nombre: string;
  ubicacion: string | null;
  estado: string;
  fecha_inicio: string | null;
  fecha_fin_estimada: string | null;
  presupuesto: number | null;
  valor_m2_usd: number | null;
  valor_venta_m2_usd: number | null;
  domicilio: string | null;
  unidades_funcionales: number | null;
  pisos: number | null;
  sup_construccion_m2: number | null;
  sup_venta_m2: number | null;
  sup_construccion_plantas_m2?: number | null;
  sup_venta_plantas_m2?: number | null;
  venta_pct_cubierta?: number | null;
  venta_pct_semicubierta?: number | null;
  venta_pct_descubierta?: number | null;
};

const formatM2 = (n: number | null | undefined) =>
  `${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(Number(n ?? 0))} m²`;

const ESTADOS = ["Proyecto", "En ejecución", "Pausada", "Finalizada"];

export default function ObraForm({
  action,
  obra,
  empresas,
  socios,
  error,
  cancelarHref,
  textoBoton,
}: {
  action: (formData: FormData) => void;
  obra?: Obra;
  empresas: Empresa[];
  socios: SocioInicial[];
  error?: string;
  cancelarHref: string;
  textoBoton: string;
}) {
  // Con superficies marcadas en las plantas, las dos salen de ahí y no se
  // escriben acá. Lo cargado a mano viaja oculto: queda guardado, sin
  // pisarse, y vuelve si se borra todo lo marcado.
  const desdePlantas = obra ? superficiesDesdePlantas(obra) : false;
  const porcentajes = obra ? porcentajesDeLaObra(obra) : PORCENTAJES_INICIALES;
  return (
    <form action={action}>
      {obra && (
        <>
          <input type="hidden" name="obra_id" value={obra.id} />
          <input type="hidden" name="slug" value={obra.slug} />
        </>
      )}

      {error && <p style={errorBox}>{error}</p>}

      <div style={panel}>
        <h3 style={sectionTitle}>Datos de la obra</h3>

        <div style={grid}>
          <label style={fieldLarge}>
            <span style={label}>Nombre</span>
            <input
              type="text"
              name="nombre"
              defaultValue={obra?.nombre ?? ""}
              placeholder="Ej: Edificio San Isidro"
              required
              style={input}
            />
          </label>

          <label style={field}>
            <span style={label}>Ubicación</span>
            <input
              type="text"
              name="ubicacion"
              defaultValue={obra?.ubicacion ?? ""}
              placeholder="Ej: San Isidro, Buenos Aires"
              style={input}
            />
          </label>

          <label style={field}>
            <span style={label}>Domicilio</span>
            <input
              type="text"
              name="domicilio"
              defaultValue={obra?.domicilio ?? ""}
              placeholder="Ej: Av. Mitre 1240"
              style={input}
            />
          </label>

          <label style={field}>
            <span style={label}>Estado</span>
            <select
              name="estado"
              defaultValue={obra?.estado ?? "Proyecto"}
              style={input}
            >
              {ESTADOS.map((estado) => (
                <option key={estado} value={estado}>
                  {estado}
                </option>
              ))}
            </select>
          </label>

          <label style={field}>
            <span style={label}>Fecha de inicio</span>
            <input
              type="date"
              name="fecha_inicio"
              defaultValue={obra?.fecha_inicio ?? ""}
              style={input}
            />
          </label>

          <label style={field}>
            <span style={label}>Fin estimado</span>
            <input
              type="date"
              name="fecha_fin_estimada"
              defaultValue={obra?.fecha_fin_estimada ?? ""}
              style={input}
            />
          </label>

          <label style={field}>
            <span style={label}>Presupuesto</span>
            <InputMonto
              name="presupuesto"
              defaultValue={obra?.presupuesto ?? ""}
              style={input}
            />
          </label>

          {desdePlantas && obra ? (
            <>
              <label style={field}>
                <span style={label}>Superficie de construcción (m²)</span>
                <input type="hidden" name="sup_construccion_m2" value={obra.sup_construccion_m2 ?? ""} />
                <input
                  type="text"
                  value={formatM2(obra.sup_construccion_plantas_m2)}
                  readOnly
                  style={inputDePlantas}
                />
                <span style={ayudaCampo}>
                  Sale de las plantas
                  {obra.sup_construccion_m2 ? ` · reemplaza los ${formatM2(obra.sup_construccion_m2)} cargados a mano` : ""}
                </span>
              </label>

              <label style={field}>
                <span style={label}>Superficie de venta (m²)</span>
                <input type="hidden" name="sup_venta_m2" value={obra.sup_venta_m2 ?? ""} />
                <input
                  type="text"
                  value={formatM2(obra.sup_venta_plantas_m2)}
                  readOnly
                  style={inputDePlantas}
                />
                <span style={ayudaCampo}>
                  Sale de las plantas
                  {obra.sup_venta_m2 ? ` · reemplaza los ${formatM2(obra.sup_venta_m2)} cargados a mano` : ""}
                </span>
              </label>
            </>
          ) : (
            <>
              <label style={field}>
                <span style={label}>Superficie de construcción (m²)</span>
                <input
                  type="number"
                  name="sup_construccion_m2"
                  min="0"
                  step="0.01"
                  defaultValue={obra?.sup_construccion_m2 ?? ""}
                  placeholder="0"
                  style={input}
                />
              </label>

              <label style={field}>
                <span style={label}>Superficie de venta (m²)</span>
                <input
                  type="number"
                  name="sup_venta_m2"
                  min="0"
                  step="0.01"
                  defaultValue={obra?.sup_venta_m2 ?? ""}
                  placeholder="0"
                  style={input}
                />
              </label>
            </>
          )}

          {/* A cuánto se vende cada tipo de superficie marcada en las
              plantas. Cada una puede tener el suyo; éste es con el que
              arranca. */}
          <div style={filaDePorcentajes}>
            {TIPOS_DE_SUPERFICIE.map(({ valor, nombre }) => (
              <label key={valor} style={field}>
                <span style={label}>Venta {nombre.toLowerCase()} (%)</span>
                <input
                  type="number"
                  name={`venta_pct_${valor}`}
                  min="0"
                  max="100"
                  step="1"
                  defaultValue={porcentajes[valor]}
                  style={input}
                />
              </label>
            ))}
          </div>

          <label style={field}>
            <span style={label}>Unidades funcionales</span>
            <input
              type="number"
              name="unidades_funcionales"
              min="1"
              step="1"
              defaultValue={obra?.unidades_funcionales ?? ""}
              placeholder="0"
              style={input}
            />
          </label>

          <label style={field}>
            <span style={label}>Pisos sobre PB</span>
            <input
              type="number"
              name="pisos"
              min="0"
              step="1"
              defaultValue={obra?.pisos ?? ""}
              placeholder="0"
              style={input}
            />
            <span style={ayudaCampo}>
              Un PB + 5 son 5. La planta baja se cuenta aparte.
            </span>
          </label>

          <label style={field}>
            <span style={label}>Objetivo por m² (USD)</span>
            <InputMonto
              name="valor_m2_usd"
              defaultValue={obra?.valor_m2_usd ?? ""}
              placeholder="Ej: 800"
              style={input}
            />
            <span style={ayudaCampo}>
              A cuántos dólares el metro se arrancó la obra.
            </span>
          </label>

          <label style={field}>
            <span style={label}>Valor de venta por m² (USD)</span>
            <InputMonto
              name="valor_venta_m2_usd"
              defaultValue={obra?.valor_venta_m2_usd ?? ""}
              placeholder="Ej: 1.800"
              style={input}
            />
            <span style={ayudaCampo}>
              Va sobre la superficie de venta, no la construida.
            </span>
          </label>
        </div>
      </div>

      <SociosEditor empresas={empresas} iniciales={socios} />

      <div style={actions}>
        <Link href={cancelarHref} style={secondaryButton}>
          Cancelar
        </Link>

        <button type="submit" style={button}>
          {textoBoton}
        </button>
      </div>
    </form>
  );
}

const panel = {
  border: "1px solid rgba(17, 17, 17, 0.06)",
  borderRadius: "18px",
  boxShadow:
    "0 1px 2px rgba(17, 17, 17, 0.04), 0 12px 28px -14px rgba(17, 17, 17, 0.16)",
  padding: "26px 28px",
};

const sectionTitle = {
  fontSize: "17px",
  fontWeight: 600,
  letterSpacing: "-0.01em",
  margin: "0 0 20px",
};

const grid = {
  display: "grid",
  gridTemplateColumns: "repeat(2, 1fr)",
  gap: "20px",
};

// `alignContent: start` mantiene los campos alineados: sin eso, una celda con
// ayuda debajo estira a su vecina y el input de al lado queda flotando a media
// altura en vez de arrancar en la misma línea.
const field = {
  display: "grid",
  gap: "8px",
  alignContent: "start" as const,
};

const filaDePorcentajes = {
  gridColumn: "1 / -1",
  display: "grid",
  gridTemplateColumns: "repeat(3, 1fr)",
  gap: "20px",
};

const fieldLarge = {
  display: "grid",
  gap: "8px",
  gridColumn: "1 / -1",
};

const ayudaCampo = {
  fontSize: "13px",
  color: "#999999",
};

const label = {
  fontSize: "13px",
  color: "#555555",
};

const input = {
  width: "100%",
  boxSizing: "border-box" as const,
  border: "1px solid #dcdcdc",
  borderRadius: "10px",
  background: "#ffffff",
  padding: "12px",
  fontSize: "14px",
  fontFamily: "Arial, Helvetica, sans-serif",
  color: "#111111",
};

// Lo que sale de las plantas se lee, no se escribe: gris, como lo apagado.
const inputDePlantas = {
  ...input,
  background: "#f5f5f5",
  color: "#555555",
};

const errorBox = {
  border: "1px solid #111111",
  borderRadius: "10px",
  padding: "14px",
  marginBottom: "20px",
  fontSize: "14px",
};

const actions = {
  display: "flex",
  justifyContent: "flex-end",
  gap: "12px",
  marginTop: "28px",
};

const button = {
  background: "#111111",
  color: "#ffffff",
  border: "none",
  borderRadius: "10px",
  padding: "14px 22px",
  fontSize: "14px",
  cursor: "pointer",
};

const secondaryButton = {
  color: "#111111",
  textDecoration: "none",
  border: "1px solid #dcdcdc",
  borderRadius: "10px",
  padding: "14px 22px",
  fontSize: "14px",
};
