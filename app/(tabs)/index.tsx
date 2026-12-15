import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Sparkles } from 'lucide-react-native';
import { supabase, type DiaryEntry } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { requestAiComment } from '@/lib/api';
import { usePlan } from '@/hooks/usePlan';

function formatDate(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export default function DiaryListScreen() {
  const { user } = useAuth();
  const { refresh: refreshPlan } = usePlan();
  const [entries, setEntries] = useState<DiaryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [commentingId, setCommentingId] = useState<string | null>(null);
  const [commentError, setCommentError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setError(null);
    const { data, error: err } = await supabase
      .from('diary_entries')
      .select('id, content, ai_comment, ai_used, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
    if (err) {
      setError(err.message);
    } else {
      setEntries((data as DiaryEntry[]) ?? []);
    }
    setLoading(false);
    setRefreshing(false);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const addComment = async (entryId: string) => {
    setCommentingId(entryId);
    setCommentError(null);
    const res = await requestAiComment(entryId);
    if (res.error) {
      setCommentError(res.error);
    } else {
      setEntries((prev) =>
        prev.map((e) => (e.id === entryId ? { ...e, ai_comment: res.aiComment ?? e.ai_comment, ai_used: true } : e)),
      );
      refreshPlan();
    }
    setCommentingId(null);
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color="#D97706" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>ひとこと日記</Text>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {commentError ? <Text style={styles.error}>{commentError}</Text> : null}

      <FlatList
        data={entries}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
          />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>まだ日記がありません。</Text>
            <Text style={styles.emptyText}>下の「書く」タブから最初のひとことを書いてみましょう。</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.date}>{formatDate(item.created_at)}</Text>
            <Text style={styles.content}>{item.content}</Text>
            {item.ai_comment ? (
              <View style={styles.aiBox}>
                <Sparkles size={14} color="#B45309" />
                <Text style={styles.aiText}>{item.ai_comment}</Text>
              </View>
            ) : commentingId === item.id ? (
              <View style={styles.aiBoxPending}>
                <ActivityIndicator size="small" color="#D97706" />
                <Text style={styles.aiPendingText}>AIがコメントを考えています...</Text>
              </View>
            ) : (
              <Pressable style={styles.aiButton} onPress={() => addComment(item.id)}>
                <Text style={styles.aiButtonText}>AIのひとことをもらう</Text>
              </Pressable>
            )}
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F4EF',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 12,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#3B2F2F',
  },
  list: {
    padding: 16,
    paddingBottom: 40,
    gap: 12,
  },
  card: {
    backgroundColor: '#FFFDF8',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#EDE7DB',
  },
  date: {
    fontSize: 12,
    color: '#9CA3AF',
    marginBottom: 6,
  },
  content: {
    fontSize: 16,
    color: '#1F2937',
    lineHeight: 24,
  },
  aiBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 10,
    padding: 10,
    backgroundColor: '#FEF3C7',
    borderRadius: 10,
  },
  aiText: {
    flex: 1,
    fontSize: 14,
    color: '#92400E',
    lineHeight: 20,
  },
  aiBoxPending: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  aiPendingText: {
    fontSize: 13,
    color: '#9CA3AF',
  },
  aiButton: {
    marginTop: 10,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: '#D97706',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  aiButtonText: {
    color: '#D97706',
    fontSize: 13,
    fontWeight: '600',
  },
  error: {
    color: '#DC2626',
    fontSize: 13,
    paddingHorizontal: 20,
    paddingBottom: 4,
  },
  empty: {
    padding: 40,
    alignItems: 'center',
    gap: 4,
  },
  emptyText: {
    color: '#6B7280',
    fontSize: 14,
    textAlign: 'center',
  },
});
