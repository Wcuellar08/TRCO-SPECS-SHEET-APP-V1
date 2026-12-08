import type { NextConfig } from "next";

/**
 * Configuración de Next.js para TRCO Spec Manager.
 *
 * Decisión de TRCO (2026-12-08): la app se publica en GitHub Pages.
 * Por eso se usa exportación estática (`output: "export"`): Next.js genera
 * archivos HTML/JS/CSS que funcionan sin servidor. Toda la seguridad de los datos
 * la aplican las Firebase Security Rules (ver firestore.rules).
 *
 * NEXT_PUBLIC_BASE_PATH: en GitHub Pages la app vive en /TRCO-SPECS-SHEET-APP-V1;
 * en la computadora local queda vacío.
 */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: "export",
  basePath: basePath || undefined,
  trailingSlash: true, // GitHub Pages sirve carpetas con index.html
  images: { unoptimized: true },
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
