import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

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
    const user = authData.user;

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) {
      return json({ error: "STRIPE_SECRET_KEY が設定されていません" }, 500);
    }
    const priceId = Deno.env.get("STRIPE_PRICE_ID");
    if (!priceId) {
      return json({ error: "STRIPE_PRICE_ID が設定されていません" }, 500);
    }

    const admin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    const { data: sub } = await admin
      .from("subscriptions")
      .select("stripe_customer_id")
      .eq("user_id", user.id)
      .maybeSingle();

    let customerId = sub?.stripe_customer_id as string | undefined;
    if (!customerId) {
      const params = new URLSearchParams();
      params.set("email", user.email ?? "");
      const res = await fetch("https://api.stripe.com/v1/customers", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${stripeKey}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: params,
      });
      if (!res.ok) {
        console.error("Stripe customer error:", await res.text());
        return json({ error: "顧客の作成に失敗しました" }, 502);
      }
      const customer = await res.json();
      customerId = customer.id;
      await admin
        .from("subscriptions")
        .upsert(
          { user_id: user.id, stripe_customer_id: customerId },
          { onConflict: "user_id" },
        );
    }

    const origin = req.headers.get("Origin") ?? "";
    const params = new URLSearchParams();
    params.set("mode", "subscription");
    params.set("price", priceId);
    params.set("customer", customerId);
    params.set("success_url", `${origin}/upgrade?status=success`);
    params.set("cancel_url", `${origin}/upgrade?status=cancel`);
    params.set("client_reference_id", user.id);

    const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${stripeKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params,
    });
    if (!res.ok) {
      console.error("Stripe session error:", await res.text());
      return json({ error: "チェックアウトセッションの作成に失敗しました" }, 502);
    }
    const session = await res.json();
    return json({ url: session.url });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "エラーが発生しました" }, 500);
  }
});
