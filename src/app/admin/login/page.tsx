"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Lock } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("admin@hotelingruma.co");
  const [password, setPassword] = useState("ingruma2026");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Credenciales incorrectas.");
        return;
      }
      router.push("/admin");
      router.refresh();
    } catch {
      setError("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F3EE] flex flex-col justify-center items-center px-4 py-12">
      <div className="w-full max-w-md bg-white border border-[#E3DED3] rounded-lg p-7">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <BrandMark className="h-11 w-auto" />
          </div>
          <Link
            href="/"
            className="text-xs text-[#626963] hover:text-[#192721] inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Ver web
          </Link>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#434B45] mb-1">
              Correo administrativo
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-sm focus:outline-none focus:border-[#192721]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#434B45] mb-1">
              Contraseña
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-[#D8D0C2] rounded-md px-3 py-2 text-sm focus:outline-none focus:border-[#192721]"
            />
          </div>

          {error && (
            <p className="text-xs text-[#8B3A3A] bg-[#FDF1F1] border border-[#ECCACA] rounded px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#192721] hover:bg-[#263B32] disabled:opacity-60 text-white text-sm font-medium py-2.5 rounded-md flex items-center justify-center gap-2 cursor-pointer"
          >
            <Lock className="w-4 h-4" />
            {loading ? "Ingresando..." : "Ingresar al panel"}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-[#EFEAE0] text-xs text-[#626963] flex items-center justify-between gap-2">
          <div>
            Acceso local inicial:{" "}
            <span className="font-mono text-[#192721]">admin@hotelingruma.co</span> /{" "}
            <span className="font-mono text-[#192721]">ingruma2026</span>
          </div>
        </div>
      </div>
    </div>
  );
}
