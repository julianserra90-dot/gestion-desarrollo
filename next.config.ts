import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // El indicador de Next (sólo en desarrollo) viene abajo a la izquierda y
  // tapa el "Salir" de la barra lateral.
  devIndicators: {
    position: "bottom-right",
  },
  experimental: {
    serverActions: {
      // Las fotos ya van comprimidas (~400 KB), pero un lote de varias suma.
      // El default de 1MB no alcanza. Los archivos pasan por el servidor camino
      // a Drive; si algún día un plano supera esto, conviene subir directo a
      // Drive desde el navegador con una URL de subida resumible.
      bodySizeLimit: "40mb",
    },
  },
  // Encabezados de seguridad en todas las respuestas. No hay CSP entera: la
  // app usa estilos en línea en todos lados y una política estricta los
  // rompería; lo que importa de ella acá es `frame-ancestors`.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Ninguna otra página puede mostrar la app dentro de un marco: es la
          // forma de engañar a alguien para que toque un botón sin saberlo.
          // `self` y no `none` porque /ver/<id> muestra archivos en un iframe
          // propio.
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          // El navegador no adivina el tipo de un archivo: un PDF servido por
          // /archivos no se puede hacer pasar por una página.
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Al salir a otro sitio no viaja la dirección completa, que en esta
          // app lleva ids de obras y gastos.
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Siempre por https, también si alguien escribe http a mano.
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          // La app no usa cámara, micrófono ni ubicación: las fotos se suben
          // como archivo.
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
