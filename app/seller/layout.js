"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import SellerSidebar from "@/components/seller/layout/SellerSidebar";
import HeaderAlertsPopover from "@/components/seller/layout/HeaderAlertsPopover";
import { SellerProvider, useSeller } from "@/components/seller/layout/SellerContext";
import { useSessionUser } from "@/services/sessionAuth";
import { getDynamicSellerProfile } from "@/services/sellerApi";

function SellerLayoutShell({ children }) {
  const { isMobileMenuOpen, closeMobileMenu, openMobileMenu } = useSeller();
  const sessionUser = useSessionUser();
  const profile = getDynamicSellerProfile(sessionUser);
  const [approvalGate, setApprovalGate] = useState({
    checked: false,
    blocked: false,
    status: null,
  });

  useEffect(() => {
    let cancelled = false;

    async function verifySellerApproval() {
      if (typeof window === "undefined") return;
      const token =
        sessionStorage.getItem("ulavan_auth_token") ||
        localStorage.getItem("ulavan_auth_token");
      if (!token) {
        setApprovalGate({ checked: true, blocked: false, status: null });
        return;
      }

      try {
        const res = await fetch("/api/user/me", {
          headers: {
            Authorization: `Bearer ${token}`,
            "Cache-Control": "no-cache, no-store, must-revalidate",
          },
          cache: "no-store",
        });

        if (res.ok) {
          const data = await res.json();
          const u = data?.user || data?.data || data;
          if (!cancelled && u) {
            try {
              sessionStorage.setItem("ulavan_user", JSON.stringify(u));
            } catch {}

            if (u.sellerOnboarded && !u.sellerApproved) {
              setApprovalGate({
                checked: true,
                blocked: true,
                status: u.sellerStatus || "Pending Review",
              });
              return;
            }
          }
        }
      } catch {
        // fallback cleanly
      }

      if (!cancelled) {
        setApprovalGate({ checked: true, blocked: false, status: null });
      }
    }

    verifySellerApproval();
    return () => {
      cancelled = true;
    };
  }, []);

  if (approvalGate.checked && approvalGate.blocked) {
    return (
      <div className="min-h-screen bg-[#F5F5EB] flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl border border-amber-200 shadow-xl max-w-md w-full p-7 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 mx-auto flex items-center justify-center font-black text-2xl">
            !
          </div>
          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
            Status: {approvalGate.status || "Pending Review"}
          </span>
          <h2 className="text-xl font-black text-[#174B35]">
            Seller Account Awaiting Admin Approval
          </h2>
          <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
            {approvalGate.status === "Rejected"
              ? "Your seller application was rejected by the Admin. Please contact support for details."
              : approvalGate.status === "Suspended"
                ? "Your seller account is currently suspended by the Admin."
                : "Your seller profile and uploaded documents are under Admin review. You can access the Seller Dashboard only after the Admin approves your account."}
          </p>
          <div className="flex items-center justify-center gap-2.5 pt-2">
            <Link
              href="/get-started"
              className="px-4 py-2.5 rounded-xl bg-[#174B35] hover:bg-[#103A29] text-white text-xs font-bold transition-colors"
            >
              Back to Role Selection
            </Link>
            <Link
              href="/login"
              className="px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold transition-colors"
            >
              Sign In Again
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F5EB] text-[#0B3C26] pt-14 lg:pt-0 overflow-x-clip">
      {/* Mobile Top Header - fixed at top on mobile/tablet so it never scrolls out of view */}
      <header className="lg:hidden fixed top-0 left-0 right-0 z-40 h-14 bg-white text-[#0B3C26] px-3 sm:px-4 flex items-center justify-between border-b border-[#DDE7CE] shadow-xs">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={openMobileMenu}
            className="p-1.5 rounded-lg text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer shrink-0"
            aria-label="Open navigation menu"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 6h16M4 12h16M4 18h16"
              />
            </svg>
          </button>
          <Link href="/seller/dashboard" className="flex items-center gap-1.5 sm:gap-2 cursor-pointer min-w-0">
            <Image
              src="/images/ulavan-mart-animated.gif"
              alt="Ulavan Mart"
              width={719}
              height={234}
              unoptimized
              priority
              className="w-[96px] xs:w-[108px] sm:w-[125px] max-h-9 h-auto object-contain shrink-0"
            />
            <span className="text-[9px] sm:text-[10px] uppercase font-extrabold text-[#0B3C26] tracking-wider px-1.5 py-0.5 rounded bg-[#C5F340] border border-[#0B3C26]/15 shrink-0">
              SELLER
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 ml-1">
          <HeaderAlertsPopover compact />

          <Link
            href="/seller/profile"
            title="View Seller Profile"
            className="w-8 h-8 rounded-full bg-[#ECF9C4] text-[#0B3C26] font-bold text-xs flex items-center justify-center border border-[#C5E37A] hover:ring-2 hover:ring-[#8DC63F]/40 transition-all cursor-pointer shrink-0"
          >
            {profile.avatarInitials || "S"}
          </Link>
        </div>
      </header>

      {/* Persistent Desktop Sidebar / Mobile Drawer */}
      <SellerSidebar
        isOpen={isMobileMenuOpen}
        onClose={closeMobileMenu}
        sellerName={profile.businessName || "Seller"}
        sellerType={profile.sellerType || "Farmer"}
      />

      {/* Main Page Content - Offset by lg:pl-64 so it never overlaps the fixed sidebar */}
      <div className="lg:pl-64 flex flex-col flex-1 min-w-0 min-h-screen overflow-x-clip">
        <main className="flex-1 p-3 xs:p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
}

export default function SellerLayout({ children }) {
  return (
    <SellerProvider>
      <SellerLayoutShell>{children}</SellerLayoutShell>
    </SellerProvider>
  );
}
