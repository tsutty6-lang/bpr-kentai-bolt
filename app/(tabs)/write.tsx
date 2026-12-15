import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Sparkles } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { requestAiComment } from '@/lib/api';
import { usePlan } from '@/hooks/usePlan';

export default function WriteScreen() {
  const { user } = useAuth();
  const { plan, used, refresh: refreshPlan } = usePlan();
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiComment, setAiComment] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);

  const save = async (withAi: boolean) => {
    setError(null);
    if (!text.trim()) {
      setError('日記を入力してください');
      return;
    }
    if (!user) {
      setError('ログインが必要です');
      return;
    }
    setSaving(true);

    const { data, error: insertError } = await supabase
      .from('diary_entries')
      .insert({ content: text.trim() })
      .select('id')
      .maybeSingle();

    if (insertError || !data) {
      setError(insertError?.message ?? '保存に失敗しました');
      setSaving(false);
      return;
    }

    setSavedId(data.id);
    setSaving(false);

    if (withAi) {
      setThinking(true);
      const res = await requestAiComment(data.id);
      setThinking(false);
      if (res.error) {
        setError(res.error);
      } else {
        setAiComment(res.aiComment ?? null);
        refreshPlan();
      }
    } else {
      setText('');
      router.push('/(tabs)');
    }
  };

  const limit = plan === 'premium' ? 100 : 5;

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Text style={styles.headerTitle}>今日のひとこと</Text>
          <Text style={styles.quota}>
            今月のAIコメント: {used} / {limit}回
          </Text>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          multiline
          placeholder="今日あったことを、気軽に書いてください..."
          placeholderTextColor="#9CA3AF"
          textAlignVertical="top"
        />

        {aiComment ? (
          <View style={styles.aiBox}>
            <Sparkles size={14} color="#B45309" />
            <Text style={styles.aiText}>{aiComment}</Text>
          </View>
        ) : null}

        {savedId ? (
          <Pressable style={styles.secondaryButton} onPress={() => router.push('/(tabs)')}>
            <Text style={styles.secondaryButtonText}>一覧に戻る</Text>
          </Pressable>
        ) : (
          <>
            <Pressable style={[styles.primaryButton, (saving || thinking) && styles.disabled]} onPress={() => save(true)} disabled={saving || thinking}>
              {thinking ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryButtonText}>保存してAIコメントをもらう</Text>
              )}
            </Pressable>
            <Pressable style={styles.secondaryButton} onPress={() => save(false)} disabled={saving || thinking}>
              <Text style={styles.secondaryButtonText}>保存だけする（AIコメントなし）</Text>
            </Pressable>
          </>
        )}

        {thinking ? <Text style={styles.thinking}>AIがコメントを考えています...</Text> : null}
      </ScrollView>
    </KeyboardAvoidingView>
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
    gap: 16,
  },
  header: {
    gap: 4,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#3B2F2F',
  },
  quota: {
    fontSize: 13,
    color: '#6B7280',
  },
  input: {
    minHeight: 180,
    borderWidth: 1,
    borderColor: '#E5E1D8',
    borderRadius: 16,
    backgroundColor: '#FFFDF8',
    padding: 16,
    fontSize: 16,
    color: '#1F2937',
    lineHeight: 24,
  },
  primaryButton: {
    backgroundColor: '#D97706',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: '#D97706',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  secondaryButtonText: {
    color: '#B45309',
    fontSize: 15,
    fontWeight: '600',
  },
  aiBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    padding: 12,
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
  },
  aiText: {
    flex: 1,
    fontSize: 14,
    color: '#92400E',
    lineHeight: 20,
  },
  error: {
    color: '#DC2626',
    fontSize: 14,
    lineHeight: 20,
  },
  thinking: {
    color: '#9CA3AF',
    fontSize: 13,
    textAlign: 'center',
  },
  disabled: {
    opacity: 0.6,
  },
});
