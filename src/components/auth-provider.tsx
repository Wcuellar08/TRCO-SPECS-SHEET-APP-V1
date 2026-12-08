"use client";

/**
 * Estado de la sesión en el navegador.
 *
 * Sin servidor (GitHub Pages), la app usa Firebase Authentication directamente.
 * El rol del usuario está en Firestore `users/{usuario}` y las Security Rules lo
 * vuelven a comprobar en CADA lectura o escritura: ocultar botones en la interfaz
 * es solo comodidad, no seguridad.
 */
import { onAuthStateChanged, type User } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { createContext, use, useCallback, useEffect, useState, type ReactNode } from "react";

import { usernameFromAuthEmail } from "@/lib/auth/username";
import { COLLECTIONS } from "@/lib/domain/paths";
import { ROLES, type Role } from "@/lib/domain/schemas";
import { resolveFirebaseEnv } from "@/lib/firebase/config";
import { getFirebaseClient } from "@/lib/firebase/client";

export type Profile = { username: string; displayName: string; role: Role };

export type AuthState =
  | { status: "loading" }
  | { status: "unconfigured" }
  | { status: "signedOut" }
  | { status: "noAccess"; user: User }
  | { status: "ready"; user: User; profile: Profile };

const AuthContext = createContext<AuthState>({ status: "loading" });
// Vuelve a leer el perfil (después de activar una cuenta o de la configuración inicial,
// la cuenta de Firebase existe antes de que su usuario quede unido).
const RefreshContext = createContext<() => void>(() => {});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(() =>
    resolveFirebaseEnv().firebase ? { status: "loading" } : { status: "unconfigured" },
  );
  const [generation, setGeneration] = useState(0);
  const refresh = useCallback(() => {
    setState({ status: "loading" });
    setGeneration((g) => g + 1);
  }, []);

  useEffect(() => {
    if (!resolveFirebaseEnv().firebase) return;
    const { auth, db } = getFirebaseClient();
    let stopProfile: (() => void) | undefined;

    const stopAuth = onAuthStateChanged(auth, (user) => {
      stopProfile?.();
      stopProfile = undefined;
      if (!user) return setState({ status: "signedOut" });
      const username = usernameFromAuthEmail(user.email);
      if (!username) return setState({ status: "noAccess", user });

      // Escucha el perfil: si el Administrador cambia el rol o desactiva la cuenta,
      // la interfaz se actualiza al instante.
      stopProfile = onSnapshot(
        doc(db, COLLECTIONS.users, username),
        (snap) => {
          const data = snap.data();
          const role = data?.role as Role | undefined;
          if (!snap.exists() || data?.active !== true || data?.uid !== user.uid || !role || !ROLES.includes(role)) {
            return setState({ status: "noAccess", user });
          }
          setState({
            status: "ready",
            user,
            profile: { username, displayName: String(data.displayName ?? username), role },
          });
        },
        () => setState({ status: "noAccess", user }),
      );
    });

    return () => {
      stopProfile?.();
      stopAuth();
    };
  }, [generation]);

  return (
    <RefreshContext value={refresh}>
      <AuthContext value={state}>{children}</AuthContext>
    </RefreshContext>
  );
}

export function useAuth(): AuthState {
  return use(AuthContext);
}

export function useRefreshAuth(): () => void {
  return use(RefreshContext);
}
