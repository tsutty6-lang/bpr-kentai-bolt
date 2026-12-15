import { supabase } from '@/lib/supabase';

const AI_COMMENT_LIMIT_FREE = 5;
const AI_COMMENT_LIMIT_PREMIUM = 100;

export const AI_COMMENT_LIMITS = {
  free: AI_COMMENT_LIMIT_FREE,
  premium: AI_COMMENT_LIMIT_PREMIUM,
};

type AiCommentResponse = {
  aiComment?: string;
  used?: number;
  limit?: number;
  premium?: boolean;
  error?: string;
};

export async function requestAiComment(entryId: string): Promise<AiCommentResponse> {
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;

  if (!accessToken) {
    return { error: 'ログインが必要です' };
  }

  try {
    const response = await fetch(
      `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/ai-comment`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ entryId }),
      },
    );

    const json = await response.json().catch(() => null);
    if (!response.ok) {
      const message =
        json && typeof json.error === 'string' ? json.error : `リクエストに失敗しました (${response.status})`;
      return { error: message, ...(json ?? {}) };
    }
    if (!json || typeof json.aiComment !== 'string') {
      return { error: 'AIコメントの形式が不正です' };
    }
    return json as AiCommentResponse;
  } catch {
    return { error: 'ネットワークエラーが発生しました' };
  }
}

export async function startCheckout(): Promise<{ url?: string; error?: string }> {
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;

  if (!accessToken) {
    return { error: 'ログインが必要です' };
  }

  try {
    const response = await fetch(
      `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/stripe-checkout`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      },
    );

    const json = await response.json().catch(() => null);
    if (!response.ok) {
      const message =
        json && typeof json.error === 'string' ? json.error : `リクエストに失敗しました (${response.status})`;
      return { error: message };
    }
    if (!json || typeof json.url !== 'string') {
      return { error: '応答の形式が不正です' };
    }
    return { url: json.url };
  } catch {
    return { error: 'ネットワークエラーが発生しました' };
  }
}

export function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}
