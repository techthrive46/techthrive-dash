"use client";

import { motion } from "framer-motion";

const ease = [0.22, 1, 0.36, 1] as const;

const MODULES = ["Projects", "Kanban", "Docs", "Canvas", "Analytics"];

/** The dark brand panel beside the auth form: headline plus a small product preview. */
export function AuthShowcase() {
  return (
    <div className="panel-ink relative flex h-full flex-col justify-between overflow-hidden rounded-[28px] p-10 xl:p-12">
      {/* Glow and a faint grid that fades out toward the edges. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 70% 55% at 80% 0%, rgba(59,139,255,0.28), transparent 60%), radial-gradient(ellipse 55% 45% at 0% 100%, rgba(34,211,238,0.12), transparent 60%)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.9) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.9) 1px, transparent 1px)",
          backgroundSize: "44px 44px",
          maskImage: "radial-gradient(ellipse 80% 70% at 60% 40%, black, transparent 75%)",
          WebkitMaskImage: "radial-gradient(ellipse 80% 70% at 60% 40%, black, transparent 75%)",
        }}
      />

      <div className="relative flex items-center gap-3">
        <BrandMark />
        <div className="leading-tight">
          <p className="text-[15px] font-semibold tracking-tight">ArsThrive</p>
          <p className="text-xs text-[var(--ink-muted)]">Workspace</p>
        </div>
      </div>

      <div className="relative">
        <motion.h2
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease }}
          className="max-w-md text-[40px] font-semibold leading-[1.08] tracking-tight xl:text-[46px]"
        >
          Everything your team ships,{" "}
          <span className="bg-gradient-to-r from-[#8fb4ff] to-[#67e8f9] bg-clip-text text-transparent">
            in one place.
          </span>
        </motion.h2>
        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.08, ease }}
          className="mt-4 max-w-sm text-[15px] leading-relaxed text-[var(--ink-muted)]"
        >
          Plan projects, move work across boards, and keep docs and diagrams next to the
          work they describe.
        </motion.p>

        <ProductPreview />
      </div>

      <motion.ul
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.5 }}
        className="relative flex flex-wrap gap-2"
      >
        {MODULES.map((name) => (
          <li
            key={name}
            className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-[var(--ink-muted)]"
          >
            {name}
          </li>
        ))}
      </motion.ul>
    </div>
  );
}

export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <span
      className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#3b8bff] to-[#22d3ee] text-[13px] font-bold text-white shadow-[0_8px_20px_-8px_rgba(59,139,255,0.8)] ${className}`}
    >
      AT
    </span>
  );
}

/** A stylised, non-interactive glimpse of the dashboard. Hidden on short screens. */
function ProductPreview() {
  return (
    <div aria-hidden className="relative mt-10 hidden h-[240px] max-w-[500px] [@media(min-height:780px)]:block">
      {/* Project card */}
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.2, ease }}
        className="absolute left-0 top-0 w-[270px] rounded-2xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur-md"
      >
        <div className="flex items-center justify-between">
          <p className="text-[13px] font-medium">Placement Prep Series</p>
          <span className="rounded-full bg-emerald-400/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
            Active
          </span>
        </div>
        <p className="mt-1 text-[11px] text-[var(--ink-muted)]">Phase · Development</p>
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: "68%" }}
            transition={{ duration: 1.2, delay: 0.6, ease }}
            className="h-full rounded-full bg-gradient-to-r from-[#3b8bff] to-[#22d3ee]"
          />
        </div>
        <div className="mt-3 flex items-center justify-between">
          <div className="flex -space-x-1.5">
            {["#3b8bff", "#a78bfa", "#34d399"].map((color) => (
              <span
                key={color}
                className="h-5 w-5 rounded-full ring-2 ring-[#1c2130]"
                style={{ background: color }}
              />
            ))}
          </div>
          <span className="text-[11px] text-[var(--ink-muted)]">68%</span>
        </div>
      </motion.div>

      {/* Mini kanban */}
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.32, ease }}
        className="absolute right-0 top-[72px] w-[200px] rounded-2xl border border-white/10 bg-white/[0.06] p-3.5 backdrop-blur-md"
      >
        <div className="grid grid-cols-3 gap-2">
          {[3, 2, 1].map((cards, column) => (
            <div key={column} className="space-y-1.5">
              <span className="block h-1 w-6 rounded-full bg-white/25" />
              {Array.from({ length: cards }, (_, index) => (
                <span
                  key={index}
                  className={`block h-6 rounded-md ${
                    column === 1 && index === 0 ? "bg-[#3b8bff]/50" : "bg-white/10"
                  }`}
                />
              ))}
            </div>
          ))}
        </div>
      </motion.div>

      {/* Approval notification */}
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.6, delay: 0.9, ease }}
        className="absolute bottom-0 left-12 z-10 flex w-[280px] items-center gap-3 rounded-2xl border border-white/10 bg-[#0d1321]/80 p-3 shadow-[0_18px_40px_-16px_rgba(0,0,0,0.8)] backdrop-blur-md"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-400/15 text-emerald-300">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="m5 12.5 4.5 4.5L19 7.5" />
          </svg>
        </span>
        <div className="min-w-0">
          <p className="text-[12px] font-medium">Your account was approved</p>
          <p className="truncate text-[11px] text-[var(--ink-muted)]">Welcome aboard. Jump into your projects.</p>
        </div>
      </motion.div>
    </div>
  );
}
