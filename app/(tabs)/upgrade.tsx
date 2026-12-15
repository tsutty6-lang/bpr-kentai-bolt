import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Check, Crown, Sparkles } from 'lucide-react-native';
import { useAuth } from '@/lib/auth';
import { AI_COMMENT_LIMITS, startCheckout } from '@/lib/api';
import { usePlan } from '@/hooks/usePlan';

export default function UpgradeScreen() {
  const { plan, used, loading } = usePlan();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upgrade = async () => {
    setError(null);
    setBusy(true);
    const res = await startCheckout();
    if (res.error) {
      setError(res.error);
      setBusy(false);
      return;
    }
    if (res.url) {
      window.open(res.url, '_blank');
      setBusy(false);
    }
  };

  const isPremium = plan === 'premium';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
      <View style={styles.header}>
        <Crown size={32} color="#D97706" />
        <Text style={styles.title}>{isPremium ? 'プレミアムプラン' : 'プレミアムプランに切り替える'}</Text>
        <Text style={styles.subtitle}>
          月500円で、AIのひとことコメントが月{AI_COMMENT_LIMITS.premium}回まで使えるようになります。
        </Text>
      </View>

      {loading ? (
        <ActivityIndicator color="#D97706" style={{ marginTop: 24 }} />
      ) : (
        <View style={styles.planCard}>
          <View style={styles.row}>
            <Text style={styles.planLabel}>現在のプラン</Text>
            <Text style={[styles.planValue, isPremium && styles.planValuePremium]}>
              {isPremium ? 'プレミアム（月500円）' : '無料'}
            </Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.planLabel}>今月のAIコメント利用</Text>
            <Text style={styles.planValue}>
              {used} / {isPremium ? AI_COMMENT_LIMITS.premium : AI_COMMENT_LIMITS.free}回
            </Text>
          </View>
        </View>
      )}

      <View style={styles.compareCard}>
        <View style={styles.compareColumn}>
          <Text style={styles.compareTitle}>無料</Text>
          <View style={styles.compareRow}>
            <Check size={16} color="#6B7280" />
            <Text style={styles.compareText}>日記を書く・保存する</Text>
          </View>
          <View style={styles.compareRow}>
            <Check size={16} color="#6B7280" />
            <Text style={styles.compareText}>AIコメント 月{AI_COMMENT_LIMITS.free}回</Text>
          </View>
        </View>
        <View style={[styles.compareColumn, styles.compareColumnPremium]}>
          <Text style={styles.compareTitlePremium}>プレミアム</Text>
          <View style={styles.compareRow}>
            <Sparkles size={16} color="#B45309" />
            <Text style={[styles.compareText, styles.compareTextPremium]}>AIコメント 月{AI_COMMENT_LIMITS.premium}回</Text>
          </View>
          <View style={styles.compareRow}>
            <Check size={16} color="#B45309" />
            <Text style={[styles.compareText, styles.compareTextPremium]}>月500円・いつでも解約可能</Text>
          </View>
        </View>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {!isPremium ? (
        <Pressable style={[styles.button, busy && styles.disabled]} onPress={upgrade} disabled={busy}>
          {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.buttonText}>月500円でアップグレードする</Text>}
        </Pressable>
      ) : (
        <View style={styles.premiumBadge}>
          <Text style={styles.premiumBadgeText}>プレミアムで利用中です。ありがとうございます。</Text>
        </View>
      )}

      <Text style={styles.note}>
        決済はStripeが安全に処理します。ブラウザで新しいタブが開きます。
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F4EF',
  },
  scroll: {
    padding: 20,
    paddingTop: 60,
    paddingBottom: 40,
    gap: 16,
  },
  header: {
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#3B2F2F',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 21,
    textAlign: 'center',
  },
  planCard: {
    backgroundColor: '#FFFDF8',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EDE7DB',
    padding: 16,
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  planLabel: {
    fontSize: 14,
    color: '#6B7280',
  },
  planValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1F2937',
  },
  planValuePremium: {
    color: '#B45309',
  },
  compareCard: {
    flexDirection: 'row',
    gap: 12,
  },
  compareColumn: {
    flex: 1,
    backgroundColor: '#FFFDF8',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EDE7DB',
    padding: 16,
    gap: 10,
  },
  compareColumnPremium: {
    backgroundColor: '#FEF3C7',
    borderColor: '#F5D98B',
  },
  compareTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#4B5563',
  },
  compareTitlePremium: {
    fontSize: 15,
    fontWeight: '700',
    color: '#B45309',
  },
  compareRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  compareText: {
    flex: 1,
    fontSize: 13,
    color: '#4B5563',
    lineHeight: 19,
  },
  compareTextPremium: {
    color: '#92400E',
  },
  button: {
    backgroundColor: '#D97706',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.6,
  },
  premiumBadge: {
    backgroundColor: '#FEF3C7',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F5D98B',
  },
  premiumBadgeText: {
    color: '#92400E',
    fontWeight: '600',
    fontSize: 14,
  },
  error: {
    color: '#DC2626',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  note: {
    fontSize: 12,
    color: '#9CA3AF',
    textAlign: 'center',
    lineHeight: 18,
  },
});
