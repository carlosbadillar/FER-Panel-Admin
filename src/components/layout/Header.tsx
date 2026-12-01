'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, LogOut, Search, ShieldCheck, User, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export default function Header() {
  const { user, signOut } = useAuth();
  const router = useRouter();
  const [buscando, setBuscando] = useState(false);
  const [query, setQuery] = useState('');
  const [menuAbierto, setMenuAbierto] = useState(false);

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    const q = query.trim();
    router.push(q ? `/dashboard/anuncios?q=${encodeURIComponent(q)}` : '/dashboard/anuncios');
    setBuscando(false);
  }

  return (
    <header className="h-16 bg-white border-b border-gray-100 flex items-center justify-between px-8 sticky top-0 z-40">
      {/* Left */}
      <div className="flex items-center gap-3">
        <h2 className="text-sm font-semibold text-gray-700">Portal de Gestión</h2>
        <span className="hidden sm:inline-flex px-2.5 py-0.5 bg-emerald-50 text-emerald-700 text-xs font-medium rounded-full border border-emerald-200">
          Fundación Esposos Rodríguez
        </span>
      </div>

      {/* Right */}
      <div className="flex items-center gap-3">
        {buscando ? (
          <form onSubmit={handleSearch} className="flex items-center gap-1.5">
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar anuncio…"
              className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm w-48 sm:w-64 outline-none focus:ring-2 focus:ring-fer-blue/30 focus:border-fer-blue"
            />
            <button
              type="button"
              onClick={() => setBuscando(false)}
              className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </form>
        ) : (
          <button
            type="button"
            title="Buscar anuncios"
            onClick={() => setBuscando(true)}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition"
          >
            <Search className="w-5 h-5" />
          </button>
        )}

        <Link
          href="/dashboard/notificaciones"
          title="Centro de Notificaciones Push"
          className="relative p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition"
        >
          <Bell className="w-5 h-5" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-fer-blue rounded-full" />
        </Link>

        <div className="relative">
          <button
            type="button"
            title="Cuenta de administrador"
            onClick={() => setMenuAbierto((v) => !v)}
            className="w-9 h-9 bg-fer-blue rounded-full flex items-center justify-center text-white hover:bg-fer-blue-dark transition"
          >
            <User className="w-5 h-5" />
          </button>
          {menuAbierto && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenuAbierto(false)} />
              <div className="absolute right-0 mt-2 w-64 rounded-xl bg-white border border-gray-100 shadow-lg py-2 z-20 text-sm">
                <div className="px-4 py-2 border-b border-gray-100">
                  <p className="font-semibold text-gray-900 truncate">{user?.email ?? 'Administrador'}</p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {user?.adminVerificado ? 'Rol verificado en Firestore' : 'Sesión activa'}
                  </p>
                </div>
                <Link
                  href="/dashboard/seguridad"
                  onClick={() => setMenuAbierto(false)}
                  className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:bg-gray-50"
                >
                  <ShieldCheck className="w-4 h-4 text-gray-400" /> Seguridad y Accesos
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMenuAbierto(false);
                    signOut();
                  }}
                  className="w-full flex items-center gap-2 px-4 py-2 text-red-600 hover:bg-red-50"
                >
                  <LogOut className="w-4 h-4" /> Cerrar sesión
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
