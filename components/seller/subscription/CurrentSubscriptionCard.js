"use client";

import React from "react";
import StatusBadge from "../ui/StatusBadge";

export default function CurrentSubscriptionCard({
  subscription,
  unlockedCategories = [],
}) {
  if (!subscription) return null;

  return (
    <div className="bg-white border border-[#DDE7CE] rounded-2xl p-4 sm:p-6 shadow-2xs space-y-5 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E7EEDB]">
        <h2 className="text-sm font-extrabold text-[#0B3C26]">
          Current subscription
        </h2>
        <StatusBadge status={subscription.status} />
      </div>

      <div className="grid grid-cols-2 gap-4 text-xs">
        <div>
          <span className="text-[#54754B] block text-[11px]">Plan</span>
          <span className="font-bold text-[#0B3C26] mt-0.5 block">
            {subscription.plan}
          </span>
        </div>
        <div>
          <span className="text-[#54754B] block text-[11px]">Price</span>
          <span className="font-bold text-[#0B3C26] mt-0.5 block">
            {subscription.price}
          </span>
        </div>
        <div>
          <span className="text-[#54754B] block text-[11px]">Duration</span>
          <span className="font-bold text-[#0B3C26] mt-0.5 block">
            {subscription.duration}
          </span>
        </div>
        <div />
        <div>
          <span className="text-[#54754B] block text-[11px]">Start date</span>
          <span className="font-bold text-[#0B3C26] mt-0.5 block">
            {subscription.startDate}
          </span>
        </div>
        <div>
          <span className="text-[#54754B] block text-[11px]">Expiry date</span>
          <span className="font-bold text-[#0B3C26] mt-0.5 block">
            {subscription.expiryDate}
          </span>
        </div>
        <div className="col-span-2">
          <span className="text-[#54754B] block text-[11px]">
            Days remaining
          </span>
          <span className="font-bold text-[#0B3C26] mt-0.5 block">
            {subscription.daysRemaining} days
          </span>
        </div>
      </div>

      {/* Unlocked Classifications Summary */}
      <div className="space-y-2">
        <div className="text-[11px] font-semibold text-[#54754B]">
          Unlocked seller classifications
        </div>
        {unlockedCategories.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {unlockedCategories.map((cat) => (
              <span
                key={cat}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#ECF9C4] border border-[#C5E37A] text-[11px] font-bold text-[#0B3C26]"
              >
                ✓ {cat}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#4E6D45]">
            No classifications unlocked yet. Choose Unlock Category above to add one.
          </p>
        )}
      </div>
    </div>
  );
}
