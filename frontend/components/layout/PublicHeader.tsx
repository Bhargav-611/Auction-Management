"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Gavel, Menu, X } from "lucide-react";

export default function PublicHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-primary)] text-[var(--color-accent)]">
            <Gavel className="h-4 w-4" />
          </span>
          <div className="leading-tight">
            <span className="font-serif text-lg font-semibold tracking-tight text-[var(--color-primary)]">
              Voltage Bids
            </span>
            <span className="hidden text-[11px] tracking-wider text-[var(--color-text-secondary)] uppercase sm:block">
              Fine Collectibles &amp; Auctions
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-2 sm:flex">
          <Link
            href="/dashboard"
            className="min-h-[38px] inline-flex items-center rounded-[var(--radius-sm)] px-3 py-1.5 text-sm font-medium text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)]"
          >
            Dashboard
          </Link>
          <Link
            href="/auth?mode=login"
            className="min-h-[38px] inline-flex items-center rounded-[var(--radius-sm)] px-3.5 py-1.5 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-muted)]"
          >
            Sign In
          </Link>
          <Link
            href="/auth?mode=register"
            className="min-h-[38px] inline-flex items-center rounded-[var(--radius-sm)] bg-[var(--color-primary)] px-4 py-1.5 text-sm font-medium text-[var(--color-text-inverse)] transition-colors hover:bg-[var(--color-primary-hover)]"
          >
            Create Account
          </Link>
        </nav>

        {/* Mobile Drawer Trigger */}
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open navigation menu"
          className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)] text-[var(--color-text)] sm:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 sm:hidden">
          <div
            className="fixed inset-0 bg-[var(--color-secondary)]/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="fixed inset-y-0 right-0 flex w-72 max-w-[85vw] flex-col border-l border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-drawer)]">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-4">
              <span className="font-serif text-base font-semibold text-[var(--color-primary)]">
                Voltage Bids
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-[var(--radius-sm)] p-1.5 text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="mt-5 flex flex-col gap-2">
              <Link
                href="/"
                onClick={() => setMobileOpen(false)}
                className="rounded-[var(--radius-sm)] px-3 py-2.5 text-sm font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-muted)]"
              >
                Home
              </Link>
              <Link
                href="/dashboard"
                onClick={() => setMobileOpen(false)}
                className="rounded-[var(--radius-sm)] px-3 py-2.5 text-sm font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-muted)]"
              >
                Dashboard
              </Link>
              <Link
                href="/auth?mode=login"
                onClick={() => setMobileOpen(false)}
                className="rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3 py-2.5 text-center text-sm font-medium text-[var(--color-text)]"
              >
                Sign In
              </Link>
              <Link
                href="/auth?mode=register"
                onClick={() => setMobileOpen(false)}
                className="rounded-[var(--radius-sm)] bg-[var(--color-primary)] px-3 py-2.5 text-center text-sm font-medium text-[var(--color-text-inverse)]"
              >
                Create Account
              </Link>
            </nav>
          </div>
        </div>
      )}
    </header>
  );
}
