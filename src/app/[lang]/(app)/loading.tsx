import { LoaderCircle } from "lucide-react";

// Se muestra mientras el servidor verifica la sesión y carga los datos de la página.
export default function Loading() {
  return (
    <div className="flex flex-1 items-center justify-center py-20">
      <LoaderCircle className="text-muted-foreground size-6 animate-spin" aria-hidden />
    </div>
  );
}
