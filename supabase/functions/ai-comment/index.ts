import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const FREE_MONTHLY_LIMIT = 5;
const PREMIUM_MONTHLY_LIMIT = 100;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData?.user) {
      return json({ error: "認証が必要です" }, 401);
    }
    const userId = authData.user.id;

    const { entryId } = await req.json();
    if (typeof entryId !== "string" || entryId.length === 0) {
      return json({ error: "entryId が必要です" }, 400);
    }

    const admin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    const { data: entry, error: entryError } = await admin
      .from("diary_entries")
      .select("id, user_id, content, ai_used")
      .eq("id", entryId)
      .maybeSingle();
    if (entryError || !entry) {
      return json({ error: "日記が見つかりません" }, 404);
    }
    if (entry.user_id !== userId) {
      return json({ error: "アクセス権がありません" }, 403);
    }
    if (entry.ai_used) {
      return json({ error: "この日記にはすでにAIコメントが付いています" }, 409);
    }

    const now = new Date();
    const month = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;

    const { data: subscription } = await admin
      .from("subscriptions")
      .select("plan, status, current_period_end")
      .eq("user_id", userId)
      .maybeSingle();

    const periodEnd = subscription?.current_period_end
      ? new Date(subscription.current_period_end)
      : null;
    const isActivePremium =
      subscription?.plan === "premium" &&
      ["active", "trialing", "past_due"].includes(subscription?.status ?? "") &&
      (!periodEnd || periodEnd.getTime() > now.getTime());

    const limit = isActivePremium ? PREMIUM_MONTHLY_LIMIT : FREE_MONTHLY_LIMIT;

    const { data: usage } = await admin
      .from("ai_usage")
      .select("count")
      .eq("user_id", userId)
      .eq("usage_month", month)
      .maybeSingle();
    const used = usage?.count ?? 0;

    if (used >= limit) {
      return json(
        {
          error: isActivePremium
            ? "今月のAIコメント利用回数（100回）に達しました"
            : "無料プランの月5回を使い切りました。プレミアムにアップグレードすると月100回使えます",
          used,
          limit,
          premium: isActivePremium,
        },
        429,
      );
    }

    const openAiKey = Deno.env.get("OPENAI_API_KEY");
    if (!openAiKey) {
      return json({ error: "OPENAI_API_KEY が設定されていません" }, 500);
    }

    const prompt = `次の日本語の日記に、優しく短いひとことコメント（全角50文字以内）を書いてください。日記の本文のみを出力し、記号や前置きは不要です。\n\n日記: ${entry.content}`;

    const openAiRes = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openAiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: "あなたは優しい日本語の相棒です。日記に寄り添うひとことを返します。" },
          { role: "user", content: prompt },
        ],
        max_tokens: 120,
        temperature: 0.8,
      }),
    });
    if (!openAiRes.ok) {
      const detail = await openAiRes.text();
      console.error("OpenAI error:", detail);
      return json({ error: "AIコメントの生成に失敗しました" }, 502);
    }
    const openAiJson = await openAiRes.json();
    const comment: string | undefined = openAiJson?.choices?.[0]?.message?.content;
    if (!comment) {
      return json({ error: "AIコメントの生成に失敗しました" }, 502);
    }

    const { data: newCount, error: usageError } = await admin.rpc(
      "increment_ai_usage",
      { p_user_id: userId, p_month: month },
    );
    if (usageError) {
      console.error("usage increment failed:", usageError.message);
    }

    const trimmed = comment.trim().slice(0, 200);
    const { data: updated, error: updateError } = await admin
      .from("diary_entries")
      .update({ ai_comment: trimmed, ai_used: true, updated_at: new Date().toISOString() })
      .eq("id", entryId)
      .select("id, ai_comment")
      .maybeSingle();
    if (updateError || !updated) {
      return json({ error: "コメントの保存に失敗しました" }, 500);
    }

    return json({
      aiComment: updated.ai_comment,
      used: newCount ?? used + 1,
      limit,
      premium: isActivePremium,
    });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "エラーが発生しました" }, 500);
  }
});
