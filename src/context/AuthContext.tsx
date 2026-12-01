'use client';

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { registrarAuditoria } from '@/services/auditoria';
import type { AuthUser } from '@/types';

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  error: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * Determina si el usuario es admin leyendo users/{uid}.isAdmin (misma fuente que firestore.rules).
 * Esto es solo UX: la seguridad real la aplican las reglas en el servidor.
 * Si las reglas de `users` aún no están desplegadas (permission-denied), se usa el respaldo
 * "sesión no anónima" y se marca adminVerificado = false para mostrarlo en Seguridad.
 */
async function toAuthUser(user: User): Promise<AuthUser> {
  const base = {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    photoURL: user.photoURL,
    provider: user.providerData[0]?.providerId ?? (user.isAnonymous ? 'anonymous' : null),
    ultimoAcceso: user.metadata.lastSignInTime ?? null,
  };
  if (user.isAnonymous) return { ...base, isAdmin: false, adminVerificado: true };
  try {
    const snap = await getDoc(doc(db, 'users', user.uid));
    return { ...base, isAdmin: snap.exists() && snap.data()?.isAdmin === true, adminVerificado: true };
  } catch (err) {
    console.warn('[FER Conecta] No se pudo verificar el rol en users/{uid}:', (err as Error)?.message);
    return { ...base, isAdmin: true, adminVerificado: false };
  }
}

function mapAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
      // Mensaje genérico a propósito: no revela si el correo existe (evita enumeración de cuentas)
      return 'Correo o contraseña incorrectos.';
    case 'auth/user-disabled':
      return 'Esta cuenta está deshabilitada. Contacta al administrador.';
    case 'auth/invalid-api-key':
    case 'auth/invalid-app-credential':
    case 'auth/app-deleted':
      return 'La configuración de Firebase no es válida. Revisa .env.local.';
    case 'auth/network-request-failed':
      return 'No se pudo contactar a Firebase. Revisa tu conexión.';
    case 'auth/too-many-requests':
      return 'Demasiados intentos fallidos. La cuenta se bloqueó temporalmente; espera unos minutos.';
    default:
      return err instanceof Error ? err.message : 'Error de autenticación';
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(
      auth,
      async (firebaseUser) => {
        setLoading(true);
        setUser(firebaseUser ? await toAuthUser(firebaseUser) : null);
        setLoading(false);
      },
      (authError) => {
        console.warn('[FER Conecta] Auth no disponible:', authError);
        setUser(null);
        setLoading(false);
      }
    );
    return unsubscribe;
  }, []);

  const signIn = async (email: string, password: string) => {
    setError(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      registrarAuditoria('login', 'Inició sesión en el panel');
    } catch (err) {
      setError(mapAuthError(err));
      throw err;
    }
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
  };

  return (
    <AuthContext.Provider value={{ user, loading, error, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
