import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const CURRENCIES = ["INR","PKR","PHP","BDT","NPR","LKR","EGP","IDR","THB","VND","UGX","GHS","KES","MAD"];
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "POST required" }, 405);


  const bearer = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const cronSecret = req.headers.get("x-fx-refresh-secret") || "";
  let authorized = false;

  const url = Deno.env.get("SUPABASE_URL");
  const publishableMap = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}");
  const secretMap = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
  const publishableKey = publishableMap.default || Deno.env.get("SUPABASE_ANON_KEY");
  const secretKey = secretMap.default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !publishableKey || !secretKey) return json({ error: "Supabase function environment is incomplete" }, 500);

  const adminClient = createClient(url, secretKey, { auth: { persistSession: false } });
  if (cronSecret) {
    const bytes = new TextEncoder().encode(cronSecret);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const hash = Array.from(new Uint8Array(digest)).map(value => value.toString(16).padStart(2, "0")).join("");
    const { data: tokenRow } = await adminClient.from("fx_refresh_tokens")
      .select("token_hash").eq("token_hash", hash).maybeSingle();
    authorized = Boolean(tokenRow);
  }
  if (!authorized && bearer) {
    const authClient = createClient(url, publishableKey, { auth: { persistSession: false } });
    const { data: userData, error: userError } = await authClient.auth.getUser(bearer);
    if (!userError && userData.user) {
      const { data: adminRow } = await adminClient.from("admin_users")
        .select("user_id").eq("user_id", userData.user.id).maybeSingle();
      authorized = Boolean(adminRow);
    }
  }
  if (!authorized) return json({ error: "Administrator authorization required" }, 401);

  try {
    const endpoint = new URL("https://api.exchangerate.fun/latest");
    endpoint.searchParams.set("base", "AED");
    const providerResponse = await fetch(endpoint, { headers: { Accept: "application/json" } });
    if (!providerResponse.ok) {
      const detail = await providerResponse.text();
      return json({ error: "Free FX provider request failed", status: providerResponse.status, detail: detail.slice(0, 500) }, 502);
    }

    const payload = await providerResponse.json();
    const providerData = payload?.rates || {};
    const updatedDate = payload?.timestamp ? new Date(Number(payload.timestamp) * 1000).toISOString() : (payload?.date || null);
    const missing = CURRENCIES.filter(code => !(Number(providerData[code] ?? providerData[code.toLowerCase()]) > 0));
    if (missing.length || !updatedDate) return json({
      error: "Free provider response is incomplete",
      missing,
      provider_timestamp_missing: !updatedDate
    }, 502);
    const updatedAt = updatedDate.includes("T") ? updatedDate : new Date(updatedDate + "T00:00:00Z").toISOString();

    const fetchedAt = new Date().toISOString();
    const values = CURRENCIES.map(code => ({
      from_currency: "AED",
      to_currency: code,
      rate: Number(providerData[code] ?? providerData[code.toLowerCase()]),
      provider: "exchangerate.fun_hourly_reference",
      provider_updated_at: updatedAt,
      fetched_at: fetchedAt,
      is_test: false
    }));

    const { error: canonicalError } = await adminClient.from("fx_rates")
      .upsert(values.map(({ is_test, ...row }) => ({ ...row, is_active: true, updated_at: fetchedAt })),
        { onConflict: "from_currency,to_currency" });
    if (canonicalError) return json({ error: "Could not update shared FX rates", detail: canonicalError.message }, 500);

    // Keep the legacy mobile ticker table in sync during the app transition.
    const { error: legacyError } = await adminClient.from("fx_rates_test")
      .upsert(values, { onConflict: "from_currency,to_currency" });
    if (legacyError) return json({ error: "Shared rates updated, but legacy ticker sync failed", detail: legacyError.message }, 500);

    return json({
      success: true,
      mode: "AUTOMATED_REFERENCE_RATES",
      provider: "exchangerate.fun",
      rate_type: "mid_market_reference",
      currencies_updated: values.length,
      provider_updated_at: updatedAt,
      fetched_at: fetchedAt,
      note: "Reference prices only; final payout is processed manually by Dubai Exchange operations."
    });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Unexpected FX refresh error" }, 500);
  }
});