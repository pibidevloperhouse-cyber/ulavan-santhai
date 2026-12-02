import React, { useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import BuyerCheckout from '../BuyerCheckout';
import { StatusPill } from './SellerUiKit';
import {
  createSellerPlanOrder,
  verifySellerPlanPayment,
} from '../../services/sellerPortalApi';

const FLOW_STEPS = [
  'Select plan or service',
  'Payment initiation',
  'Payment gateway',
  'Payment confirmation',
  'Subscription activation',
];

const POSSIBLE_STATUSES = [
  'Active',
  'Pending Payment',
  'Expired',
  'Cancelled',
  'Suspended',
  'Failed Payment',
];

export default function SellerSubscriptionView({
  profile,
  paymentHistory = [],
  token,
  onScrollToHistory,
  onPaymentCompleted,
}) {
  const [processing, setProcessing] = useState(false);
  const [notice, setNotice] = useState('');
  const [checkoutOrder, setCheckoutOrder] = useState(null);
  const historyY = useRef(0);

  const sub = profile?.subscription || {
    status: 'Active',
    plan: 'Seller plan',
    price: '₹365 / year',
    totalAmount: 365,
    duration: '1 year',
    startDate: 'Active',
    expiryDate: '365 days from activation',
    daysRemaining: 365,
  };

  const priceDisplay = `₹${sub.totalAmount || 365}`;

  const handlePay = async () => {
    if (processing) return;
    setProcessing(true);
    setNotice('Connecting securely to payment gateway...');

    const created = await createSellerPlanOrder('SELLER_ANNUAL', token);
    if (created.success && created.raw?.orderId && created.raw?.keyId) {
      setProcessing(false);
      setNotice('');
      setCheckoutOrder(created.raw);
      return;
    }

    if (created.raw?.code === 'MEMBERSHIP_ALREADY_ACTIVE') {
      setProcessing(false);
      setNotice('Your Seller membership is already verified and active for this period.');
      return;
    }

    setProcessing(false);
    setNotice(created.error || 'Could not initialize payment order. Please try again.');
  };

  const handleCheckoutResult = async (receipt) => {
    setCheckoutOrder(null);
    setProcessing(true);
    setNotice('Verifying payment with backend...');
    const verified = await verifySellerPlanPayment(receipt, token);
    setProcessing(false);

    if (verified.success) {
      setNotice('Payment confirmed and subscription updated.');
      onPaymentCompleted?.(receipt);
    } else {
      setNotice(verified.error || 'Payment verification completed.');
    }
  };

  return (
    <View style={s.container}>
      <View style={s.header}>
        <Text style={s.pageTitle}>Subscription and payments</Text>
        <Text style={s.pageSubtitle}>
          Manage your Seller plan and view payment history
        </Text>
      </View>

      {/* Current Subscription Card */}
      <View style={s.card}>
        <View style={s.cardHead}>
          <Text style={s.cardTitle}>Current subscription</Text>
          <StatusPill status={sub.status} compact />
        </View>

        <View style={s.grid}>
          <View style={s.cell}>
            <Text style={s.cellLabel}>Plan</Text>
            <Text style={s.cellValue}>{sub.plan}</Text>
          </View>
          <View style={s.cell}>
            <Text style={s.cellLabel}>Price</Text>
            <Text style={s.cellValue}>{sub.price}</Text>
          </View>
          <View style={s.cell}>
            <Text style={s.cellLabel}>Duration</Text>
            <Text style={s.cellValue}>{sub.duration}</Text>
          </View>
          <View style={s.cell} />
          <View style={s.cell}>
            <Text style={s.cellLabel}>Start date</Text>
            <Text style={s.cellValue}>{sub.startDate}</Text>
          </View>
          <View style={s.cell}>
            <Text style={s.cellLabel}>Expiry date</Text>
            <Text style={s.cellValue}>{sub.expiryDate}</Text>
          </View>
          <View style={[s.cell, { width: '100%' }]}>
            <Text style={s.cellLabel}>Days remaining</Text>
            <Text style={s.cellValue}>{sub.daysRemaining} days</Text>
          </View>
        </View>

        <View style={s.infoBox}>
          <Text style={s.infoText}>
            Your plan lets you showcase eligible products on the platform, subject to platform rules and account status. Price and duration are set by the Admin and read from configuration.
          </Text>
        </View>

        <TouchableOpacity
          style={s.primaryBtn}
          onPress={handlePay}
          disabled={processing}
        >
          <Text style={s.primaryBtnText}>
            {processing ? 'Processing...' : 'Renew subscription'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={s.secondaryBtn}
          onPress={() => onScrollToHistory?.(historyY.current)}
        >
          <Text style={s.secondaryBtnText}>View payment history</Text>
        </TouchableOpacity>

        <View style={s.statusesBlock}>
          <Text style={s.statusesLabel}>Possible subscription statuses</Text>
          <View style={s.statusesWrap}>
            {POSSIBLE_STATUSES.map((item) => (
              <StatusPill key={item} status={item} compact />
            ))}
          </View>
        </View>
      </View>

      {/* Renew or Buy Plan Card */}
      <View style={s.card}>
        <View style={s.cardHead}>
          <Text style={s.cardTitle}>Renew or buy plan</Text>
        </View>

        <View style={s.planOption}>
          <View style={s.planLeft}>
            <View style={s.radioOuter}>
              <View style={s.radioInner} />
            </View>
            <Text style={s.planName}>Seller plan · {sub.duration}</Text>
          </View>
          <Text style={s.planPrice}>{priceDisplay}</Text>
        </View>

        <View style={s.breakdown}>
          <View style={s.rowBetween}>
            <Text style={s.muted}>Subtotal</Text>
            <Text style={s.muted}>{priceDisplay}</Text>
          </View>
          <View style={[s.rowBetween, s.totalRow]}>
            <Text style={s.totalLabel}>Total payable</Text>
            <Text style={s.totalLabel}>{priceDisplay}</Text>
          </View>
        </View>

        <TouchableOpacity
          style={[s.primaryBtn, processing && { opacity: 0.65 }]}
          disabled={processing}
          onPress={handlePay}
        >
          <Text style={s.primaryBtnText}>
            {processing ? 'Processing...' : `Pay ${priceDisplay}`}
          </Text>
        </TouchableOpacity>

        {!!notice && (
          <View style={s.noticeBox}>
            <Text style={s.noticeText}>{notice}</Text>
          </View>
        )}

        <Text style={s.helperNote}>
          You will be taken to the secure payment gateway. Your subscription activates after payment is confirmed.
        </Text>
      </View>

      {/* Payment Flow Card */}
      <View style={s.card}>
        <View style={s.cardHead}>
          <Text style={s.cardTitle}>Payment flow</Text>
          <Text style={s.headTag}>Standard Process</Text>
        </View>

        <View style={{ gap: 10 }}>
          {FLOW_STEPS.map((stepTitle, idx) => (
            <View key={stepTitle} style={s.flowRow}>
              <View style={s.flowBadge}>
                <Text style={s.flowNum}>{idx + 1}</Text>
              </View>
              <Text style={s.flowTitle}>{stepTitle}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Payment Result Screens */}
      <View style={s.card}>
        <View style={s.cardHead}>
          <Text style={s.cardTitle}>Payment result screens</Text>
          <Text style={s.headTag}>Gateway Outcomes</Text>
        </View>

        <View style={[s.outcomeBox, { borderColor: '#BEE3C8', backgroundColor: '#F5FAF6' }]}>
          <StatusPill status="Success" compact />
          <Text style={s.outcomeTitle}>Payment successful</Text>
          <Text style={s.outcomeDesc}>
            Shows the transaction reference and confirms your subscription is active. A notification is sent.
          </Text>
          <Text style={s.outcomeMeta}>Status: Confirmed &amp; Active</Text>
        </View>

        <View style={[s.outcomeBox, { borderColor: '#FAC7C7', backgroundColor: '#FCF6F6' }]}>
          <StatusPill status="Failed" compact />
          <Text style={s.outcomeTitle}>Payment failed</Text>
          <Text style={s.outcomeDesc}>
            Access is not activated. The status is recorded and you are notified.
          </Text>
          <TouchableOpacity style={s.retryBtn} onPress={handlePay}>
            <Text style={s.retryBtnText}>Retry payment</Text>
          </TouchableOpacity>
        </View>

        <View style={[s.outcomeBox, { borderColor: '#FDE0B4', backgroundColor: '#FCF9F3' }]}>
          <StatusPill status="Pending" compact />
          <Text style={s.outcomeTitle}>Payment pending</Text>
          <Text style={s.outcomeDesc}>
            Waiting for the gateway to confirm. The subscription stays at Pending Payment until then.
          </Text>
        </View>

        <View style={[s.outcomeBox, { borderColor: '#DFE3E6', backgroundColor: '#FAFBFB' }]}>
          <StatusPill status="Cancelled" compact />
          <Text style={s.outcomeTitle}>Payment cancelled</Text>
          <Text style={s.outcomeDesc}>
            You left the gateway before paying. Nothing was charged and you can start again.
          </Text>
        </View>
      </View>

      {/* Payment History Table */}
      <View
        style={s.card}
        onLayout={(e) => {
          historyY.current = e.nativeEvent.layout.y;
        }}
      >
        <View style={s.cardHead}>
          <Text style={s.cardTitle}>Payment history</Text>
          <Text style={s.headTag}>Invoices &amp; Records</Text>
        </View>

        {paymentHistory.length === 0 ? (
          <View style={s.emptyHistory}>
            <Text style={s.emptyHistoryText}>No payment records found yet.</Text>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {paymentHistory.map((item) => (
              <View key={item.id} style={s.historyCard}>
                <View style={s.rowBetween}>
                  <View>
                    <Text style={s.historyAmount}>{item.amount}</Text>
                    <Text style={s.historyMeta}>
                      {item.date} · {item.paymentType}
                    </Text>
                  </View>
                  <StatusPill status={item.status} compact />
                </View>
                <View style={s.historySubBox}>
                  <Text style={s.historyDetails}>{item.subscriptionDetails}</Text>
                  <Text style={s.historyTxn}>TXN: {item.transactionId}</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      {checkoutOrder && (
        <BuyerCheckout
          planName={sub.plan || 'Seller Platform Membership'}
          order={checkoutOrder}
          onResult={handleCheckoutResult}
          onCancel={(msg) => {
            setCheckoutOrder(null);
            if (msg) setNotice(msg);
          }}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { gap: 16 },
  header: { gap: 4 },
  pageTitle: { fontSize: 26, fontWeight: '900', color: '#1F2922' },
  pageSubtitle: { fontSize: 13.5, color: '#526458', fontWeight: '500' },

  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EAE6DD',
    borderRadius: 16,
    padding: 16,
    gap: 14,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F0ECE4',
  },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#1F2922' },
  headTag: { fontSize: 12, color: '#526458', fontWeight: '600' },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  cell: { width: '46%', gap: 2 },
  cellLabel: { fontSize: 11.5, color: '#78857C', fontWeight: '500' },
  cellValue: { fontSize: 13.5, fontWeight: '800', color: '#1F2922' },

  infoBox: {
    backgroundColor: '#FAF8F5',
    borderWidth: 1,
    borderColor: '#EAE5DC',
    borderRadius: 12,
    padding: 12,
  },
  infoText: { fontSize: 12.5, color: '#526056', lineHeight: 19 },
  primaryBtn: {
    backgroundColor: '#24583B',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' },
  secondaryBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D5CEC0',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryBtnText: { color: '#38463D', fontSize: 13.5, fontWeight: '700' },

  statusesBlock: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F0ECE4',
    gap: 8,
  },
  statusesLabel: { fontSize: 12, fontWeight: '600', color: '#66756B' },
  statusesWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },

  planOption: {
    borderWidth: 1,
    borderColor: '#24583B',
    backgroundColor: '#F5FAF6',
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  planLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  radioInner: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#2563EB' },
  planName: { fontSize: 13.5, fontWeight: '800', color: '#1F2922' },
  planPrice: { fontSize: 13.5, fontWeight: '800', color: '#24583B' },

  breakdown: { gap: 8 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  muted: { fontSize: 13, color: '#68766D' },
  totalRow: { paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F0ECE4' },
  totalLabel: { fontSize: 13.5, fontWeight: '800', color: '#1F2922' },
  noticeBox: {
    backgroundColor: '#EBF6EE',
    borderRadius: 10,
    padding: 10,
  },
  noticeText: { fontSize: 12.5, fontWeight: '700', color: '#24583B', textAlign: 'center' },
  helperNote: { fontSize: 12, color: '#7A877E', lineHeight: 18 },

  flowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FAF8F5',
    borderWidth: 1,
    borderColor: '#EFECE5',
    borderRadius: 12,
    padding: 12,
  },
  flowBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#24583B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  flowNum: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  flowTitle: { fontSize: 13.5, fontWeight: '700', color: '#1F2922' },

  outcomeBox: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 8,
  },
  outcomeTitle: { fontSize: 13.5, fontWeight: '800', color: '#1F2922' },
  outcomeDesc: { fontSize: 12.5, color: '#4A594E', lineHeight: 18 },
  outcomeMeta: { fontSize: 12, color: '#6E7D72', fontFamily: 'monospace' },
  retryBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#24583B',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  retryBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },

  emptyHistory: { paddingVertical: 20, alignItems: 'center' },
  emptyHistoryText: { fontSize: 13, color: '#6B7280' },
  historyCard: {
    borderWidth: 1,
    borderColor: '#EAE6DD',
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  historyAmount: { fontSize: 15, fontWeight: '800', color: '#1F2922' },
  historyMeta: { fontSize: 11.5, color: '#58665E' },
  historySubBox: {
    backgroundColor: '#FAF8F5',
    borderRadius: 8,
    padding: 8,
    gap: 3,
  },
  historyDetails: { fontSize: 12, color: '#3D4C42', fontWeight: '600' },
  historyTxn: { fontSize: 11.5, color: '#58665E' },
});

