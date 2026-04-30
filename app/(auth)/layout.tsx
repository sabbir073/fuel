import Link from "next/link";
import { Fuel } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Left: brand panel */}
      <div className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-gradient-to-br from-brand-600 via-brand-500 to-emerald-600 p-12 text-white">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/15 backdrop-blur">
            <Fuel className="h-5 w-5" />
          </div>
          <div>
            <div className="text-lg font-semibold">NSFS</div>
            <div className="text-xs text-emerald-100">Bangladesh National Smart Fuel System</div>
          </div>
        </div>
        <div>
          <h2 className="text-3xl font-semibold leading-tight">
            One card. Every vehicle. Every depot.
            <br />
            Real-time control, end-to-end.
          </h2>
          <p className="mt-4 max-w-md text-emerald-50/90 text-sm">
            From the Ministry of Power, Energy & Mineral Resources — managing fuel
            distribution and subsidy disbursement at national scale, with full transparency
            for every citizen.
          </p>
        </div>
        <div className="text-xs text-emerald-100/70">
          © 2026 Bangladesh Petroleum Corporation · v1.0
        </div>
        {/* Decorative blobs */}
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
      </div>

      {/* Right: auth form */}
      <div className="flex items-center justify-center bg-slate-50 p-6 dark:bg-slate-950 lg:p-12">
        <div className="w-full max-w-md">
          <div className="lg:hidden mb-6 flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-brand-500 text-white">
              <Fuel className="h-4 w-4" />
            </div>
            <div className="text-sm font-semibold">NSFS</div>
          </div>
          {children}
          <div className="mt-8 text-center text-xs text-slate-500 dark:text-slate-400">
            <Link href="/" className="hover:text-brand-600">Back to home</Link>
            <span className="mx-2">·</span>
            <a href="tel:16xxx" className="hover:text-brand-600">Helpline 16xxx</a>
            <span className="mx-2">·</span>
            <Link href="/transparency" className="hover:text-brand-600">Transparency portal</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
