/**
 * El look de las pantallas de fuera de la app —entrar, recuperar la contraseña,
 * aceptar una invitación, elegir contraseña—: un panel solo en el medio, sin
 * barra lateral, porque quien está ahí todavía no entró o recién llega.
 */

export const page = {
  minHeight: "100vh",
  background: "#F3F4F6",
  color: "#1C2026",
  fontFamily: "Arial, Helvetica, sans-serif",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "40px",
};

export const panel = {
  border: "1px solid rgba(28, 32, 38, 0.06)",
  borderRadius: "8px",
  boxShadow:
    "0 1px 2px rgba(28, 32, 38, 0.04), 0 12px 28px -14px rgba(28, 32, 38, 0.16)",
  padding: "40px",
  width: "100%",
  maxWidth: "400px",
  display: "grid",
  gap: "20px",
};

export const marca = {
  margin: "4px 0 8px",
  display: "flex",
  justifyContent: "center",
};

export const errorBox = {
  border: "1px solid #1C2026",
  borderRadius: "6px",
  padding: "12px",
  margin: 0,
  fontSize: "14px",
};

export const field = {
  display: "grid",
  gap: "8px",
};

export const label = {
  fontSize: "13px",
  color: "#4A525D",
};

export const input = {
  width: "100%",
  boxSizing: "border-box" as const,
  border: "1px solid #D9DDE3",
  borderRadius: "6px",
  background: "#ffffff",
  padding: "12px",
  fontSize: "14px",
  fontFamily: "Arial, Helvetica, sans-serif",
  color: "#1C2026",
};

export const button = {
  background: "#1C2026",
  color: "#ffffff",
  border: "none",
  borderRadius: "6px",
  padding: "14px 20px",
  fontSize: "14px",
  cursor: "pointer",
  marginTop: "4px",
};

export const okBox = {
  ...errorBox,
  border: "1px solid #D9DDE3",
  background: "#F7F8F9",
  lineHeight: 1.5,
};

export const texto = {
  margin: 0,
  fontSize: "14px",
  lineHeight: 1.5,
  color: "#4A525D",
};

export const enlace = {
  margin: 0,
  fontSize: "13px",
  color: "#4A525D",
  textAlign: "center" as const,
};
