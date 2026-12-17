"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Gavel, ShieldCheck, Users } from "lucide-react";
import { PublicAuctionListItem } from "@/lib/api";
import { formatCurrency } from "@/lib/format";
import { Card } from "@/components/ui/Card";
import StatusBadge from "@/components/ui/StatusBadge";
import CountdownTimer from "@/components/auctions/CountdownTimer";

interface AuctionCardProps {
  auction: PublicAuctionListItem;
}

export default function AuctionCard({ auction }: AuctionCardProps) {
  const isSealed = auction.auction_type !== "Open-bid";
  const currentOrBase =
    auction.current_highest_bid !== null && !isSealed
      ? auction.current_highest_bid
      : auction.base_price;
  const priceLabel =
    isSealed && auction.status !== "COMPLETED"
      ? "Opening Reserve"
      : auction.current_highest_bid !== null
        ? "Current Bid"
        : "Base Price";

  const countdownTarget =
    auction.status === "UPCOMING" ? auction.start_time : auction.end_time;
  const countdownPrefix = auction.status === "UPCOMING" ? "Starts in" : "Ends in";
  const ctaLabel =
    auction.status === "LIVE"
      ? "Enter Live Room"
      : auction.status === "UPCOMING"
        ? "View & Register"
        : "View Lot";

  return (
    <Card className="flex flex-col justify-between overflow-hidden transition-colors hover:border-[var(--color-border-strong)]">
      <div>
        {/* Lot Visual Header */}
        <div className="relative flex h-40 flex-col justify-between border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] p-4">
          <div className="flex items-center justify-between gap-2">
            <StatusBadge status={auction.status} />
            <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-text-secondary)]">
              <ShieldCheck className="h-3 w-3 text-[var(--color-success)]" />
              Expert Verified
            </span>
          </div>

          <div className="flex items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-[var(--color-text-secondary)] uppercase">
                {auction.category_name} · {auction.condition}
              </p>
              <p className="mt-0.5 text-xs font-medium text-[var(--color-primary)]">
                {auction.auction_type}
                {auction.proxy_bidding_enabled ? " · Proxy Enabled" : ""}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-primary)]">
              <Gavel className="h-4 w-4" />
            </div>
          </div>
        </div>

        {/* Lot Content */}
        <div className="p-5">
          <h3 className="line-clamp-2 font-serif text-base font-semibold leading-snug text-[var(--color-primary)]">
            {auction.title}
          </h3>
          {auction.brand && (
            <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
              {auction.brand}
            </p>
          )}

          {/* Key Figures */}
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--color-border)] pt-3.5">
            <div>
              <p className="text-[11px] font-medium text-[var(--color-text-secondary)] uppercase">
                {priceLabel}
              </p>
              <p className="mt-0.5 text-base font-semibold text-[var(--color-text)] tabular-nums">
                {formatCurrency(currentOrBase)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-[var(--color-text-secondary)] uppercase">
                Min Increment
              </p>
              <p className="mt-0.5 text-sm font-medium text-[var(--color-text)] tabular-nums">
                {formatCurrency(auction.minimum_bid_increment)}
              </p>
            </div>
          </div>

          {auction.estimated_min_price && auction.estimated_max_price && (
            <p className="mt-2.5 text-xs text-[var(--color-text-secondary)] tabular-nums">
              Expert Estimate:{" "}
              <span className="font-medium text-[var(--color-text)]">
                {formatCurrency(auction.estimated_min_price)} –{" "}
                {formatCurrency(auction.estimated_max_price)}
              </span>
            </p>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="border-t border-[var(--color-border)] bg-[var(--color-bg)] px-5 py-3.5">
        <div className="flex items-center justify-between gap-2 text-xs text-[var(--color-text-secondary)]">
          {(auction.status === "LIVE" || auction.status === "UPCOMING") ? (
            <CountdownTimer
              targetTime={countdownTarget}
              label={`${countdownPrefix}:`}
              expiredLabel={auction.status === "UPCOMING" ? "Starting..." : "Closing..."}
              className="font-medium text-[var(--color-primary)]"
            />
          ) : (
            <span>Lot #{auction.auction_id}</span>
          )}
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Users className="h-3.5 w-3.5" />
            {auction.participant_count}
          </span>
        </div>

        <Link
          href={`/auctions/${auction.auction_id}`}
          className="mt-3 inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-[var(--radius-sm)] bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-[var(--color-text-inverse)] transition-colors hover:bg-[var(--color-primary-hover)]"
        >
          {ctaLabel}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </Card>
  );
}
