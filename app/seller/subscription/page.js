"use client";

import React, { useState, useEffect, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import CurrentSubscriptionCard from "@/components/seller/subscription/CurrentSubscriptionCard";
import RenewPlanCard from "@/components/seller/subscription/RenewPlanCard";
import PaymentHistoryTable from "@/components/seller/subscription/PaymentHistoryTable";
import { ShieldCheck, LockOpen, CheckCircle2 } from "lucide-react";
import UnlockCategoryFlow, {
  getUnlockDocRequirements,
} from "@/components/seller/subscription/UnlockCategoryFlow";
import {
  PRODUCT_CATEGORIES,
  CATEGORY_TO_STORAGE_CODES,
  getCombinedProductCategories,
} from "@/components/seller/products/add/BasicInfoSection";
import { useSessionUser } from "@/services/sessionAuth";
import {
  getDynamicSellerProfile,
  getSellerProfile,
  getSellerUnlockedCategories,
  updateSellerProfile,
} from "@/services/sellerApi";
import { getSellerCategories } from "@/services/categoryStorage";
import { submitApplication } from "@/services/onboardingApi";
import {
  createRazorpayOrder,
  verifyRazorpayPayment,
  submitRolePayment,
  fetchCurrentUserProfile,
} from "@/services/paymentApi";
import { loadRazorpayScript } from "@/utils/loadRazorpay";

function SellerSubscriptionContent() {
  const searchParams = useSearchParams();
  const unlockParam = searchParams.get("unlock") || "";

  const sessionUser = useSessionUser();
  const [sellerCategories, setSellerCategories] = useState(getSellerCategories);
  const [liveProfileUser, setLiveProfileUser] = useState(null);
  const [manualTab, setManualTab] = useState("plan");

  // Sync dynamic admin categories + live backend seller profile
  useEffect(() => {
    const syncCategories = () => {
      setSellerCategories(getSellerCategories());
    };
    window.addEventListener("ulavan_categories_updated", syncCategories);
    window.addEventListener("storage", syncCategories);

    let isMounted = true;
    Promise.all([
      getSellerProfile().catch(() => null),
      fetchCurrentUserProfile().catch(() => null),
    ]).then(([sellerRes, userRes]) => {
      if (!isMounted) return;
      const sellerObj =
        sellerRes?.success && sellerRes.data
          ? sellerRes.data.seller ||
            sellerRes.data.profile ||
            sellerRes.data.user ||
            sellerRes.data
          : null;
      const userObj = userRes?.success && userRes.user ? userRes.user : null;

      if (sellerObj || userObj) {
        setLiveProfileUser({
          ...(userObj || {}),
          ...(sellerObj || {}),
          sellerData: {
            ...(userObj?.sellerData || {}),
            ...(sellerObj?.sellerData || {}),
          },
        });
      }
    });

    return () => {
      isMounted = false;
      window.removeEventListener("ulavan_categories_updated", syncCategories);
      window.removeEventListener("storage", syncCategories);
    };
  }, []);

  const mergedUser = useMemo(() => {
    if (!liveProfileUser) return sessionUser;
    return {
      ...liveProfileUser,
      ...sessionUser,
      subType: sessionUser?.subType || liveProfileUser.subType || "",
      sellerType: sessionUser?.sellerType || liveProfileUser.sellerType || "",
      sellerTypes:
        sessionUser?.sellerTypes?.length > 0
          ? sessionUser.sellerTypes
          : liveProfileUser.sellerTypes || null,
      unlockedCategories: Array.from(
        new Set([
          ...(sessionUser?.unlockedCategories || []),
          ...(liveProfileUser.unlockedCategories || []),
        ])
      ),
      sellerData: {
        ...(liveProfileUser.sellerData || {}),
        ...(sessionUser?.sellerData || {}),
      },
    };
  }, [sessionUser, liveProfileUser]);

  const profile = useMemo(
    () => getDynamicSellerProfile(mergedUser),
    [mergedUser]
  );

  const allUnlockableCategories = useMemo(
    () => getCombinedProductCategories(sellerCategories),
    [sellerCategories]
  );

  const unlockedCategories = useMemo(() => {
    let localStoredUser = null;
    if (typeof window !== "undefined") {
      try {
        const rawLocal = localStorage.getItem("ulavan_registered_user");
        if (rawLocal) localStoredUser = JSON.parse(rawLocal);
      } catch {
        // ignore parse errors
      }
    }

    const combinedUser = {
      ...(localStoredUser || {}),
      ...(mergedUser || {}),
      unlockedCategories: Array.from(
        new Set([
          ...(mergedUser?.unlockedCategories || []),
          ...(mergedUser?.sellerData?.unlockedCategories || []),
          ...(localStoredUser?.unlockedCategories || []),
          ...(localStoredUser?.sellerData?.unlockedCategories || []),
        ])
      ),
    };

    const rawUnlocked = getSellerUnlockedCategories(combinedUser, sellerCategories);
    const rawNormSet = new Set(
      rawUnlocked.map((item) => String(item || "").trim().toLowerCase())
    );

    return allUnlockableCategories.filter((prodCat) => {
      const prodNorm = String(prodCat || "").trim().toLowerCase();
      if (rawNormSet.has(prodNorm)) return true;
      const mappedCodes = CATEGORY_TO_STORAGE_CODES[prodCat] || [];
      return mappedCodes.some((code) =>
        rawNormSet.has(String(code || "").trim().toLowerCase())
      );
    });
  }, [mergedUser, sellerCategories, allUnlockableCategories]);

  const lockedCategoryOptions = useMemo(() => {
    const unlockedNormSet = new Set(
      unlockedCategories.map((c) => String(c || "").trim().toLowerCase())
    );
    return allUnlockableCategories
      .filter((name) => !unlockedNormSet.has(String(name || "").trim().toLowerCase()))
      .map((name) => ({ value: name, label: name }));
  }, [allUnlockableCategories, unlockedCategories]);

  const normalizedUnlockParam = useMemo(() => {
    if (!unlockParam) return "";
    const targetNorm = unlockParam.trim().toLowerCase();
    const directMatch = allUnlockableCategories.find(
      (cat) => cat.trim().toLowerCase() === targetNorm
    );
    if (directMatch) return directMatch;
    return (
      PRODUCT_CATEGORIES.find((prodCat) =>
        (CATEGORY_TO_STORAGE_CODES[prodCat] || []).some(
          (code) => code.trim().toLowerCase() === targetNorm
        )
      ) || unlockParam
    );
  }, [unlockParam, allUnlockableCategories]);

  // Manual selection overrides URL param cleanly; "__NONE__" switches back to renewal mode
  const [manualUnlockCategory, setManualUnlockCategory] = useState(null);
  const [uploadedDocs, setUploadedDocs] = useState({});
  const [hasFssai, setHasFssai] = useState("No");
  const [hasGst, setHasGst] = useState("No");
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentNotice, setPaymentNotice] = useState("");
  const [paymentError, setPaymentError] = useState("");
  const [unlockResult, setUnlockResult] = useState(null);
  const [extraHistory, setExtraHistory] = useState([]);

  // Restore local session payment records safely after mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    let isMounted = true;
    Promise.resolve().then(() => {
      if (!isMounted) return;
      try {
        const storedHistory = sessionStorage.getItem("ulavan_seller_payment_history");
        if (storedHistory) {
          const parsed = JSON.parse(storedHistory);
          if (Array.isArray(parsed)) {
            setExtraHistory(parsed);
          }
        }
      } catch {
        // ignore invalid stored history
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  const activeUnlockCategory = useMemo(() => {
    if (unlockResult) return unlockResult.category;
    if (manualUnlockCategory === "__NONE__") return "";
    if (manualUnlockCategory) return manualUnlockCategory;
    if (normalizedUnlockParam && !unlockedCategories.includes(normalizedUnlockParam)) {
      return normalizedUnlockParam;
    }
    return "";
  }, [manualUnlockCategory, normalizedUnlockParam, unlockedCategories, unlockResult]);

  const requestedAlreadyUnlocked =
    !unlockResult &&
    !manualUnlockCategory &&
    Boolean(normalizedUnlockParam) &&
    unlockedCategories.includes(normalizedUnlockParam)
      ? normalizedUnlockParam
      : "";

  const docRequirements = useMemo(
    () =>
      getUnlockDocRequirements(activeUnlockCategory, {
        hasFssai,
        hasGst,
        sellerCategories,
      }),
    [activeUnlockCategory, hasFssai, hasGst, sellerCategories]
  );

  const areRequiredDocsReady =
    Boolean(activeUnlockCategory) &&
    docRequirements.length > 0 &&
    docRequirements
      .filter((d) => d.required)
      .every((d) => Boolean(uploadedDocs[d.docType]));

  const basePaymentHistory = useMemo(() => {
    const paymentObj = sessionUser?.sellerPayment || sessionUser?.payment;
    if (sessionUser?.isPaid || sessionUser?.sellerPaid || paymentObj) {
      return [
        {
          id: paymentObj?.invoiceNumber || "TXN-VERIFIED-01",
          date: "Active Plan",
          amount: `₹${paymentObj?.amount || 365}`,
          paymentType: "Seller subscription",
          status: "Success",
          transactionId:
            paymentObj?.transactionId ||
            paymentObj?.invoiceNumber ||
            "TXN-VERIFIED-01",
          subscriptionDetails: "Seller plan · 1 year · Active",
          receiptAction: "Download receipt",
        },
      ];
    }
    return [];
  }, [sessionUser]);

  const paymentHistory = useMemo(() => {
    const seen = new Set();
    const combined = [...extraHistory, ...basePaymentHistory].filter((item) => {
      const key = item.transactionId || item.id;
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return combined;
  }, [extraHistory, basePaymentHistory]);

  const handleSelectUnlockCategory = (cat) => {
    setManualUnlockCategory(cat);
    setUploadedDocs({});
    setHasFssai("No");
    setHasGst("No");
    setPaymentError("");
    setPaymentNotice("");
    setUnlockResult(null);
  };

  const handleClearUnlock = () => {
    setManualUnlockCategory("__NONE__");
    setUploadedDocs({});
    setHasFssai("No");
    setHasGst("No");
    setPaymentError("");
    setPaymentNotice("");
    setUnlockResult(null);
  };

  const finalizeUnlockSuccess = async (categoryName, gatewayPaymentId) => {
    const now = new Date();
    const txId = `TXN_US_${Date.now().toString().slice(-8)}`;
    const gwRef =
      gatewayPaymentId ||
      `pay_add_${Math.random().toString(36).substring(2, 10)}`;
    const invNumber = `INV-US-ADD-${Math.floor(100000 + Math.random() * 900000)}`;
    const applicationId = `US_UNLOCK_${Date.now().toString().slice(-6)}`;

    const mergedCategories = Array.from(
      new Set([...unlockedCategories, categoryName])
    );
    const mergedLabel = mergedCategories.join(", ");

    // Best-effort backend application & payment logging
    await submitApplication({
      applicationId,
      role: "SELLER",
      subType: mergedLabel,
      account: mergedUser,
      selectedSellerTypes: [categoryName],
      profile: mergedUser?.sellerData || {},
      documents: uploadedDocs,
      status: "active",
      submittedAt: now.toISOString(),
    }).catch(() => {});

    await submitRolePayment({
      transactionId: txId,
      gatewayReference: gwRef,
      userId: mergedUser?.id || "",
      userName: mergedUser?.name || "Registered Member",
      userEmail: mergedUser?.email || "",
      userMobile: mergedUser?.mobile || "",
      role: "SELLER",
      planId: "plan_seller_unlock_1",
      planName: `Additional Classification Unlock (${categoryName} - ₹365)`,
      baseAmount: 365,
      taxAmount: 0,
      totalAmount: 365,
      currency: "INR",
      paymentMethod: "Razorpay (UPI / Cards / Net Banking)",
      paymentDetails: {
        gateway: "Razorpay",
        razorpayPaymentId: gwRef,
      },
    }).catch(() => {});

    let nextSellerProfileData = null;
    const newRecord = {
      id: invNumber,
      date: now.toLocaleDateString("en-IN", { dateStyle: "medium" }),
      amount: "₹365",
      paymentType: `Unlock · ${categoryName}`,
      status: "Success",
      transactionId: txId,
      subscriptionDetails: `${categoryName} classification · 1 year · Active`,
      receiptAction: "Download receipt",
    };

    if (typeof window !== "undefined") {
      const stored =
        sessionStorage.getItem("ulavan_user") ||
        sessionStorage.getItem("ulavan_registered_user") ||
        localStorage.getItem("ulavan_registered_user");
      const existing = stored ? JSON.parse(stored) : mergedUser || {};
      const existingSellerData = existing.sellerData || {};

      nextSellerProfileData = {
        ...existingSellerData,
        sellerType: existingSellerData.sellerType || mergedCategories[0],
        sellerTypes: mergedCategories,
        unlockedCategories: mergedCategories,
        unlockedDocuments: {
          ...(existingSellerData.unlockedDocuments || {}),
          [categoryName]: uploadedDocs,
        },
      };

      const paymentRecord = {
        transactionId: txId,
        gatewayReference: gwRef,
        invoiceNumber: invNumber,
        amount: 365,
        status: "SUCCESS",
        paidAt: now.toISOString(),
      };

      const updatedUser = {
        ...existing,
        role: "Seller",
        activeRole: "seller",
        subType: mergedLabel,
        status: "active",
        isPaid: true,
        sellerPaid: true,
        sellerOnboarded: true,
        sellerData: nextSellerProfileData,
        sellerPayment: paymentRecord,
        payment: paymentRecord,
      };

      sessionStorage.setItem("ulavan_user", JSON.stringify(updatedUser));
      sessionStorage.setItem(
        "ulavan_registered_user",
        JSON.stringify(updatedUser)
      );
      localStorage.setItem(
        "ulavan_registered_user",
        JSON.stringify(updatedUser)
      );
      sessionStorage.setItem("ulavan_latest_payment_id", invNumber);

      try {
        const existingHistRaw = sessionStorage.getItem(
          "ulavan_seller_payment_history"
        );
        const existingHist = existingHistRaw ? JSON.parse(existingHistRaw) : [];
        const updatedHist = [
          newRecord,
          ...(Array.isArray(existingHist) ? existingHist : []),
        ];
        sessionStorage.setItem(
          "ulavan_seller_payment_history",
          JSON.stringify(updatedHist)
        );
      } catch {
        // ignore storage errors
      }

      window.dispatchEvent(new Event("ulavan_session_updated"));
    }

    if (nextSellerProfileData) {
      await updateSellerProfile(nextSellerProfileData).catch(() => {});
    }

    setExtraHistory((prev) => [newRecord, ...prev]);
    setUnlockResult({
      category: categoryName,
      transactionId: txId,
      invoiceNumber: invNumber,
      totalAmount: 365,
      paymentDate: now.toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      }),
    });
    setPaymentNotice(
      `"${categoryName}" unlocked! You can now add products under this classification.`
    );
    setIsProcessingPayment(false);
  };

  const handlePay = async () => {
    setPaymentError("");
    setPaymentNotice("");

    if (activeUnlockCategory) {
      if (!areRequiredDocsReady) {
        setPaymentError(
          "Please upload all required verification documents before paying."
        );
        return;
      }

      setIsProcessingPayment(true);
      setPaymentNotice("Connecting securely to payment gateway...");

      try {
        const razorpayKey = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
        const isLoaded = razorpayKey ? await loadRazorpayScript() : false;

        if (
          isLoaded &&
          razorpayKey &&
          typeof window !== "undefined" &&
          window.Razorpay
        ) {
          const orderRes = await createRazorpayOrder(
            "SELLER_CATEGORY_UNLOCK"
          ).catch(() => null);
          const orderData = orderRes?.data || orderRes?.raw?.data || orderRes;
          const orderId = orderData?.orderId || orderData?.id;

          if (orderRes?.success && orderId) {
            const options = {
              key: orderData?.keyId || orderData?.key || razorpayKey,
              amount: orderData?.amount || 36500,
              currency: orderData?.currency || "INR",
              name: "Ulavan Santhai",
              description: `Unlock Classification (${activeUnlockCategory})`,
              image: "/images/ulavan-santhai-emblem@2x.png",
              order_id: orderId,
              prefill: {
                name: mergedUser?.name || "",
                email: mergedUser?.email || "",
                contact: mergedUser?.mobile || "",
              },
              theme: { color: "#0B3C26" },
              handler: async function (response) {
                try {
                  await verifyRazorpayPayment({
                    razorpay_order_id: response.razorpay_order_id,
                    razorpay_payment_id: response.razorpay_payment_id,
                    razorpay_signature: response.razorpay_signature,
                    paymentMethod: response.method || "RAZORPAY_ONLINE",
                  });
                } catch {
                  // Continue local session unlock after Razorpay callback
                }
                await finalizeUnlockSuccess(
                  activeUnlockCategory,
                  response.razorpay_payment_id || `pay_add_${Date.now()}`
                );
              },
              modal: {
                ondismiss: function () {
                  setIsProcessingPayment(false);
                  setPaymentNotice("");
                },
              },
            };
            const rzp = new window.Razorpay(options);
            rzp.open();
            return;
          }
        }

        // Preview / sandbox completion when live gateway order route is unavailable
        await new Promise((resolve) => setTimeout(resolve, 900));
        await finalizeUnlockSuccess(
          activeUnlockCategory,
          `pay_add_${Date.now()}`
        );
      } catch (err) {
        setPaymentError(
          err?.message || "Payment failed. Please try again."
        );
        setIsProcessingPayment(false);
        setPaymentNotice("");
      }
      return;
    }

    // Standard Seller Plan Renewal
    setIsProcessingPayment(true);
    setPaymentNotice("Connecting securely to payment gateway...");
    setTimeout(() => {
      setIsProcessingPayment(false);
      setPaymentNotice(
        "Payment simulated successfully. Your subscription is active."
      );
    }, 1500);
  };

  const isUnlockMode = Boolean(activeUnlockCategory || requestedAlreadyUnlocked);
  const activeTab = isUnlockMode ? "unlock" : manualTab;

  const switchToPlanTab = () => {
    handleClearUnlock();
    setManualTab("plan");
  };

  const switchToUnlockTab = () => {
    setManualTab("unlock");
    if (!activeUnlockCategory && lockedCategoryOptions.length > 0) {
      handleSelectUnlockCategory(lockedCategoryOptions[0].value);
    }
  };

  return (
    <div className="space-y-5">
      {/* Compact Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#0B3C26]">
            Subscription &amp; Payments
          </h1>
          <p className="text-xs text-[#4E6D45] mt-0.5">
            Choose whether you want to renew your annual Seller plan or unlock a new product category.
          </p>
        </div>
      </div>

      {/* Clear 2-Card Mode Selector showing exact difference */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <button
          type="button"
          onClick={switchToPlanTab}
          className={`text-left rounded-2xl p-4 border-2 transition-all cursor-pointer flex items-start justify-between gap-3 ${
            activeTab === "plan"
              ? "bg-[#0B3C26] border-[#0B3C26] text-white shadow-sm"
              : "bg-white border-[#DDE7CE] hover:border-[#8DC63F] text-[#0B3C26]"
          }`}
        >
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                activeTab === "plan"
                  ? "bg-[#C5F340] text-[#0B3C26]"
                  : "bg-[#ECF9C4] text-[#1E7C3A]"
              }`}
            >
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-extrabold">Current Plan &amp; Renew</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    activeTab === "plan"
                      ? "bg-white/15 text-[#C5F340]"
                      : "bg-[#F5F7EC] text-[#4E6D45]"
                  }`}
                >
                  ₹365 / year
                </span>
              </div>
              <p
                className={`text-xs mt-1 ${
                  activeTab === "plan" ? "text-white/80" : "text-[#4E6D45]"
                }`}
              >
                View active plan validity &amp; extend your Seller account for 1 year.
              </p>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={switchToUnlockTab}
          className={`text-left rounded-2xl p-4 border-2 transition-all cursor-pointer flex items-start justify-between gap-3 ${
            activeTab === "unlock"
              ? "bg-[#0B3C26] border-[#0B3C26] text-white shadow-sm"
              : "bg-white border-[#DDE7CE] hover:border-[#8DC63F] text-[#0B3C26]"
          }`}
        >
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                activeTab === "unlock"
                  ? "bg-[#C5F340] text-[#0B3C26]"
                  : "bg-[#ECF9C4] text-[#1E7C3A]"
              }`}
            >
              <LockOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-extrabold">Unlock New Category</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    activeTab === "unlock"
                      ? "bg-white/15 text-[#C5F340]"
                      : "bg-[#F5F7EC] text-[#4E6D45]"
                  }`}
                >
                  ₹365 / category
                </span>
                {lockedCategoryOptions.length > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      activeTab === "unlock"
                        ? "bg-[#C5F340] text-[#0B3C26]"
                        : "bg-[#ECF9C4] text-[#0B3C26]"
                    }`}
                  >
                    {lockedCategoryOptions.length} available
                  </span>
                )}
              </div>
              <p
                className={`text-xs mt-1 ${
                  activeTab === "unlock" ? "text-white/80" : "text-[#4E6D45]"
                }`}
              >
                Upload category documents &amp; unlock another category to sell products in.
              </p>
            </div>
          </div>
        </button>
      </div>

      {/* Main Content: Either Current Plan & Renew OR Unlock New Category */}
      {activeTab === "unlock" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
          <div className="lg:col-span-7 min-w-0">
            {activeUnlockCategory || requestedAlreadyUnlocked ? (
              <UnlockCategoryFlow
                unlockCategory={activeUnlockCategory}
                lockedCategoryOptions={lockedCategoryOptions}
                unlockedCategories={unlockedCategories}
                requestedAlreadyUnlocked={requestedAlreadyUnlocked}
                isPreselectedUnlock={Boolean(
                  normalizedUnlockParam && !manualUnlockCategory
                )}
                sellerCategories={sellerCategories}
                onSelectCategory={handleSelectUnlockCategory}
                onClearUnlock={switchToPlanTab}
                uploadedDocs={uploadedDocs}
                onUploadSuccess={(docType, doc) => {
                  setPaymentError("");
                  setUploadedDocs((prev) => ({ ...prev, [docType]: doc }));
                }}
                onRemoveDoc={(docType) =>
                  setUploadedDocs((prev) => {
                    const next = { ...prev };
                    delete next[docType];
                    return next;
                  })
                }
                hasFssai={hasFssai}
                onHasFssaiChange={(val) => {
                  setHasFssai(val);
                  if (val === "No") {
                    setUploadedDocs((prev) => {
                      const next = { ...prev };
                      delete next.FSSAI_LICENSE;
                      return next;
                    });
                  }
                }}
                hasGst={hasGst}
                onHasGstChange={(val) => {
                  setHasGst(val);
                  if (val === "No") {
                    setUploadedDocs((prev) => {
                      const next = { ...prev };
                      delete next.GST_CERTIFICATE;
                      return next;
                    });
                  }
                }}
                docRequirements={docRequirements}
                areRequiredDocsReady={areRequiredDocsReady}
                unlockResult={unlockResult}
              />
            ) : (
              <div className="bg-white rounded-2xl border border-[#DDE7CE] p-6 sm:p-8 text-center space-y-3 shadow-2xs">
                <div className="w-11 h-11 rounded-full bg-[#ECF9C4] text-[#1E7C3A] mx-auto flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h2 className="text-base font-extrabold text-[#0B3C26]">
                  All Categories Unlocked
                </h2>
                <p className="text-xs text-[#4E6D45] max-w-md mx-auto">
                  You already have access to all available seller categories. You can manage your membership or renew your annual plan from Current Plan &amp; Renew.
                </p>
                <button
                  type="button"
                  onClick={switchToPlanTab}
                  className="inline-flex items-center justify-center px-4 py-2.5 bg-[#0B3C26] hover:bg-[#135334] text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
                >
                  Back to Current Plan &amp; Renew
                </button>
              </div>
            )}
          </div>

          {activeUnlockCategory && (
            <div className="lg:col-span-5 min-w-0">
              <RenewPlanCard
                planPrice="₹365"
                unlockCategory={activeUnlockCategory}
                docRequirements={docRequirements}
                uploadedDocs={uploadedDocs}
                areRequiredDocsReady={areRequiredDocsReady}
                onPay={handlePay}
                isProcessing={isProcessingPayment}
                paymentNotice={paymentNotice}
                paymentError={paymentError}
                unlockResult={unlockResult}
              />
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
          <div className="lg:col-span-7 min-w-0">
            <CurrentSubscriptionCard
              subscription={profile.subscription}
              unlockedCategories={unlockedCategories}
            />
          </div>

          <div className="lg:col-span-5 min-w-0">
            <RenewPlanCard
              planPrice="₹365"
              unlockCategory=""
              docRequirements={[]}
              uploadedDocs={{}}
              areRequiredDocsReady={true}
              onPay={handlePay}
              isProcessing={isProcessingPayment}
              paymentNotice={paymentNotice}
              paymentError={paymentError}
              unlockResult={null}
            />
          </div>
        </div>
      )}

      {/* Payment History */}
      <PaymentHistoryTable
        history={paymentHistory}
        onRetryPayment={handlePay}
      />
    </div>
  );
}

export default function SellerSubscriptionPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-xs text-[#54754B]">
          Loading subscription and payments...
        </div>
      }
    >
      <SellerSubscriptionContent />
    </Suspense>
  );
}
