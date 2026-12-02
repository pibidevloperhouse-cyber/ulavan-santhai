import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import {
  SELLER_CREAM,
  SellerDrawerModal,
  SellerTopHeader,
} from '../components/seller/SellerUiKit';
import SellerDashboardView from '../components/seller/SellerDashboardView';
import SellerProductsView from '../components/seller/SellerProductsView';
import SellerAddProductView from '../components/seller/SellerAddProductView';
import SellerEnquiriesView from '../components/seller/SellerEnquiriesView';
import SellerSubscriptionView from '../components/seller/SellerSubscriptionView';
import SellerNotificationsView from '../components/seller/notifications/SellerNotificationsView';
import SellerProfileView from '../components/seller/SellerProfileView';
import {
  buildSellerProfileSummary,
  deleteSellerProduct,
  fetchProductCategories,
  fetchSellerDashboard,
  fetchSellerEnquiries,
  fetchSellerNotifications,
  fetchSellerPaymentHistory,
  fetchSellerPlans,
  fetchSellerProducts,
  markSellerNotificationsRead,
  respondToSellerEnquiry,
  SELLER_CATEGORIES_LIST,
  toggleSellerProductStatus,
} from '../services/sellerPortalApi';
import { clearSessionCache, getSessionCache } from '../services/authService';

export default function SellerPortal({
  user,
  token,
  onLogout,
  onNavigateToGetStarted,
  onOpenSellerOnboarding,
  onUserUpdated,
}) {
  const [activeTab, setActiveTab] = useState('dashboard'); // dashboard | products | addProduct | enquiries | subscription | notifications | profile
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [productsLoading, setProductsLoading] = useState(false);

  const [liveUser, setLiveUser] = useState(user);
  const [dashboardData, setDashboardData] = useState(null);
  const [planInfo, setPlanInfo] = useState(null);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState(SELLER_CATEGORIES_LIST);
  const [enquiries, setEnquiries] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [paymentHistory, setPaymentHistory] = useState([]);

  const [editingProduct, setEditingProduct] = useState(null);
  const [productStatusFilter, setProductStatusFilter] = useState('All statuses');

  const scrollRef = useRef(null);
  const activeToken = token || getSessionCache()?.token || '';
  const mergedUser = useMemo(
    () => ({ ...(user || {}), ...(liveUser || {}) }),
    [user, liveUser]
  );

  const profile = useMemo(
    () => buildSellerProfileSummary(mergedUser, dashboardData, planInfo),
    [mergedUser, dashboardData, planInfo]
  );

  const syncAllSellerData = useCallback(async () => {
    const sellerId = mergedUser?.id || mergedUser?.userId;
    setProductsLoading(true);
    try {
      const [
        dashRes,
        planRes,
        prodRes,
        catRes,
        enqRes,
        notifRes,
        historyRes,
      ] = await Promise.all([
        fetchSellerDashboard(activeToken, mergedUser),
        fetchSellerPlans(activeToken),
        fetchSellerProducts({}, activeToken, sellerId),
        fetchProductCategories(activeToken),
        fetchSellerEnquiries(sellerId, activeToken),
        fetchSellerNotifications(sellerId, activeToken),
        fetchSellerPaymentHistory(activeToken, mergedUser),
      ]);

      if (dashRes.liveUser) {
        setLiveUser((prev) => ({ ...(prev || {}), ...dashRes.liveUser }));
        onUserUpdated?.(dashRes.liveUser);
      }
      if (dashRes.dashboard) {
        setDashboardData(dashRes.dashboard);
      }
      if (planRes) {
        setPlanInfo(planRes);
      }
      if (prodRes.success) {
        setProducts(prodRes.data);
      }
      if (catRes.success && catRes.dbCategories.length > 0) {
        // Merge DB categories with known classification metadata
        const merged = [...SELLER_CATEGORIES_LIST];
        for (const dbCat of catRes.dbCategories) {
          const exists = merged.some(
            (c) =>
              (c.code || '').toLowerCase() === String(dbCat.name || '').toLowerCase() ||
              c.name.toLowerCase() === String(dbCat.name || '').toLowerCase()
          );
          if (!exists && dbCat.name) {
            merged.push({
              id: dbCat.id || dbCat.name,
              name: dbCat.name,
              code: dbCat.name,
              subcategories: [],
            });
          }
        }
        setCategories(merged);
      }
      if (Array.isArray(enqRes)) {
        setEnquiries(enqRes);
      }
      if (Array.isArray(notifRes)) {
        setNotifications(notifRes);
      }
      if (Array.isArray(historyRes)) {
        setPaymentHistory(historyRes);
      }
    } finally {
      setProductsLoading(false);
    }
  }, [activeToken, mergedUser?.id]);

  useEffect(() => {
    syncAllSellerData();
  }, [syncAllSellerData]);

  const navigate = useCallback((tab) => {
    if (tab !== 'addProduct') setEditingProduct(null);
    if (tab === 'products') setProductStatusFilter('All statuses');
    setActiveTab(tab);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (drawerOpen) {
        setDrawerOpen(false);
        return true;
      }
      if (activeTab === 'addProduct') {
        navigate('products');
        return true;
      }
      if (activeTab !== 'dashboard') {
        navigate('dashboard');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [drawerOpen, activeTab, navigate]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await syncAllSellerData();
    setRefreshing(false);
  };

  const handleLogout = () => {
    clearSessionCache();
    onLogout?.();
  };

  const unreadNotifCount = notifications.filter((n) => n.unread).length;
  const newEnqCount = enquiries.filter((e) => e.status === 'New').length;

  return (
    <View style={s.screen}>
      <SellerTopHeader
        initials={profile.avatarInitials}
        enquiryCount={newEnqCount}
        notificationCount={unreadNotifCount}
        enquiries={enquiries}
        notifications={notifications}
        onOpenDrawer={() => setDrawerOpen(true)}
        onNavigate={navigate}
      />

      <ScrollView
        ref={scrollRef}
        style={s.scroll}
        contentContainerStyle={s.scrollContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
      >
        {activeTab === 'dashboard' && (
          <SellerDashboardView
            profile={profile}
            products={products}
            enquiries={enquiries}
            notifications={notifications}
            onNavigate={navigate}
            onNavigateProductsWithStatus={(status) => {
              setProductStatusFilter(status || 'All statuses');
              setEditingProduct(null);
              setActiveTab('products');
              scrollRef.current?.scrollTo({ y: 0, animated: false });
            }}
            onSwitchRole={onNavigateToGetStarted}
          />
        )}

        {activeTab === 'products' && (
          <SellerProductsView
            products={products}
            categories={categories}
            loading={productsLoading}
            initialStatusFilter={productStatusFilter}
            onAddProduct={() => {
              setEditingProduct(null);
              setActiveTab('addProduct');
              scrollRef.current?.scrollTo({ y: 0, animated: false });
            }}
            onEditProduct={(prod) => {
              setEditingProduct(prod);
              setActiveTab('addProduct');
              scrollRef.current?.scrollTo({ y: 0, animated: false });
            }}
            onToggleStatus={async (id, nextStatus) => {
              const res = await toggleSellerProductStatus(
                id,
                nextStatus,
                activeToken,
                profile.id
              );
              if (res.success) await syncAllSellerData();
            }}
            onDeleteProduct={async (id) => {
              const res = await deleteSellerProduct(id, activeToken, profile.id);
              if (res.success) await syncAllSellerData();
            }}
            onRefresh={syncAllSellerData}
          />
        )}

        {activeTab === 'addProduct' && (
          <SellerAddProductView
            editingProduct={editingProduct}
            profile={profile}
            categories={categories}
            token={activeToken}
            sellerId={profile.id}
            onSaved={async () => {
              setEditingProduct(null);
              await syncAllSellerData();
              navigate('products');
            }}
            onCancel={() => {
              setEditingProduct(null);
              navigate('products');
            }}
            onUnlockClassification={() => {
              onOpenSellerOnboarding?.();
            }}
          />
        )}

        {activeTab === 'enquiries' && (
          <SellerEnquiriesView
            enquiries={enquiries}
            onSendResponse={async (id, text) => {
              const res = await respondToSellerEnquiry(
                id,
                text,
                activeToken,
                profile.id
              );
              setEnquiries((prev) =>
                prev.map((item) =>
                  item.id === id ? { ...item, status: 'Replied' } : item
                )
              );
              if (res.success) await syncAllSellerData();
            }}
          />
        )}

        {activeTab === 'subscription' && (
          <SellerSubscriptionView
            profile={profile}
            paymentHistory={paymentHistory}
            token={activeToken}
            onScrollToHistory={(y) =>
              scrollRef.current?.scrollTo({ y, animated: true })
            }
            onPaymentCompleted={async () => {
              await syncAllSellerData();
            }}
          />
        )}

        {activeTab === 'notifications' && (
          <SellerNotificationsView
            notifications={notifications}
            onMarkAllRead={async () => {
              setNotifications((prev) =>
                prev.map((n) => ({ ...n, unread: false }))
              );
              await markSellerNotificationsRead(activeToken, profile.id);
            }}
            onToggleRead={(id) =>
              setNotifications((prev) =>
                prev.map((n) =>
                  n.id === id ? { ...n, unread: !n.unread } : n
                )
              )
            }
          />
        )}

        {activeTab === 'profile' && (
          <SellerProfileView
            profile={profile}
            user={mergedUser}
            token={activeToken}
            categories={categories}
            onProfileSaved={async (updatedForm) => {
              setLiveUser((prev) => ({
                ...(prev || {}),
                name: updatedForm.businessName || prev?.name,
                email: updatedForm.email || prev?.email,
                mobile:
                  String(updatedForm.phone || '').replace(/\D/g, '') ||
                  prev?.mobile,
                useAsBuyerToo: updatedForm.useAsBuyerToo,
                notificationChannels: updatedForm.notificationChannels,
                sellerData: {
                  ...(prev?.sellerData || {}),
                  sellerType: updatedForm.sellerType,
                  businessName: updatedForm.businessName,
                  farmAddress: updatedForm.address,
                  village: updatedForm.city,
                  pinCode: updatedForm.pinCode,
                  farmerCrops: updatedForm.categories,
                },
              }));
              await syncAllSellerData();
            }}
            onSwitchToBuyer={onNavigateToGetStarted}
            onLogout={handleLogout}
          />
        )}
      </ScrollView>

      <SellerDrawerModal
        visible={drawerOpen}
        activeScreen={activeTab}
        sellerName={profile.businessName || 'Seller'}
        sellerType={profile.sellerType || 'Farmer'}
        initials={profile.avatarInitials}
        enquiryCount={newEnqCount}
        notificationCount={unreadNotifCount}
        onClose={() => setDrawerOpen(false)}
        onSelectScreen={navigate}
        onLogout={handleLogout}
      />
    </View>
  );
}

const s = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: SELLER_CREAM,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 18,
    paddingBottom: Platform.OS === 'android' ? 54 : 34,
  },
});
