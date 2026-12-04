"use client";

import { AuthShowcase, BrandMark } from "@/components/auth/auth-showcase";
import { RequireGuest } from "@/components/auth/auth-guard";
import { ThemeToggleCompact } from "@/components/theme-toggle-compact";
import { motion, MotionConfig } from "framer-motion";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireGuest>
      <MotionConfig reducedMotion="user">
        <div className="tech-canvas grid min-h-dvh lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
          {/* Brand panel: desktop only. */}
          <aside className="hidden p-3 lg:block">
            <div className="sticky top-3 h-[calc(100dvh-1.5rem)]">
              <AuthShowcase />
            </div>
          </aside>

          <main className="flex min-h-dvh flex-col px-5 py-5 sm:px-8">
            <header className="flex items-center justify-between">
              <div className="flex items-center gap-2.5 lg:invisible">
                <BrandMark className="h-9 w-9 rounded-lg text-xs" />
                <span className="text-[15px] font-semibold tracking-tight">ArsThrive</span>
              </div>
              <ThemeToggleCompact />
            </header>

            <div className="flex flex-1 items-center justify-center py-10">
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="w-full max-w-[400px]"
              >
                {children}
              </motion.div>
            </div>

            <footer className="text-center text-xs text-[var(--muted-light)]">
              © {new Date().getFullYear()} ArsThrive
            </footer>
          </main>
        </div>
      </MotionConfig>
    </RequireGuest>
  );
}
