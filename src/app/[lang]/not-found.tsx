import Link from "next/link";

// Página 404 bilingüe (se muestra en ambos idiomas porque aquí no se conoce el idioma de forma fiable).
export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-2 px-4 text-center">
      <h1 className="text-2xl font-semibold">Página no encontrada · Page not found</h1>
      <p className="text-muted-foreground">
        La página que buscas no existe. · The page you are looking for does not exist.
      </p>
      <Link href="/" className="mt-4 underline underline-offset-4">
        Volver al inicio · Back to home
      </Link>
    </main>
  );
}
