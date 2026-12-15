import { useEffect, useState } from 'react';
import type { AiUsage, Subscription } from '@/lib/supabase';
import { supabase } from '@/lib/supabase';
import { currentMonth } from '@/lib/api';

export type PlanState = {
  plan: 'free' | 'premium';
  used: number;
  loading: boolean;
  error: string | null;
  refresh: () => void;
};

export function usePlan(): PlanState {
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [usage, setUsage] = useState<AiUsage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);

      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        if (!cancelled) {
          setSubscription(null);
          setUsage(null);
          setLoading(false);
        }
        return;
      }

      const month = currentMonth();
      const [subResult, usageResult] = await Promise.all([
        supabase.from('subscriptions').select('plan, status, current_period_end').maybeSingle(),
        supabase.from('ai_usage').select('usage_month, count').eq('usage_month', month).maybeSingle(),
      ]);

      if (cancelled) return;

      if (subResult.error) setError(subResult.error.message);
      if (usageResult.error) setError(usageResult.error.message);

      setSubscription((subResult.data as Subscription | null) ?? null);
      setUsage((usageResult.data as AiUsage | null) ?? null);
      setLoading(false);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [tick]);

  return {
    plan: subscription?.plan ?? 'free',
    used: usage?.count ?? 0,
    loading,
    error,
    refresh: () => setTick((t) => t + 1),
  };
}
