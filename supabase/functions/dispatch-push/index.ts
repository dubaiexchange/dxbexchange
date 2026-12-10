import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  try {
    const suppliedSecret = req.headers.get("x-push-secret") || "";
    const { data: validSecret, error: secretError } = await supabase.rpc(
      "is_valid_push_dispatch_secret",
      { p_secret: suppliedSecret },
    );
    if (secretError || validSecret !== true) return new Response("Unauthorized", { status: 401 });

    const { notification_id } = await req.json();
    if (typeof notification_id !== "string") {
      return Response.json({ error: "notification_id is required" }, { status: 400 });
    }
    const { data: notification, error: notificationError } = await supabase
      .from("app_notifications")
      .select("id,recipient_user_id,title,body,entity_type,entity_id,push_sent_at")
      .eq("id", notification_id)
      .maybeSingle();
    if (notificationError) throw notificationError;
    if (!notification) return Response.json({ error: "Notification not found" }, { status: 404 });
    if (notification.push_sent_at) return Response.json({ ok: true, duplicate: true });

    const { data: tokens, error: tokenError } = await supabase
      .from("push_tokens")
      .select("id,expo_push_token")
      .eq("user_id", notification.recipient_user_id)
      .eq("is_active", true);
    if (tokenError) throw tokenError;
    if (!tokens?.length) return Response.json({ ok: true, delivered: 0, reason: "No registered devices" });

    const messages = tokens.map((token) => ({
      to: token.expo_push_token, sound: "default", title: notification.title,
      body: notification.body, priority: "high", ttl: 3600, channelId: "transfers",
      data: { notification_id: notification.id, entity_type: notification.entity_type, entity_id: notification.entity_id },
    }));
    const expoResponse = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { "Accept": "application/json", "Accept-encoding": "gzip, deflate", "Content-Type": "application/json" },
      body: JSON.stringify(messages),
    });
    const expoResult = await expoResponse.json();
    if (!expoResponse.ok) throw new Error("Expo Push Service returned HTTP " + expoResponse.status);
    const tickets = Array.isArray(expoResult.data) ? expoResult.data : [expoResult.data];
    for (let i = 0; i < tickets.length; i++) {
      if (tickets[i]?.details?.error === "DeviceNotRegistered") {
        await supabase.from("push_tokens").update({ is_active: false }).eq("id", tokens[i].id);
      }
    }
    await supabase.from("app_notifications").update({ push_sent_at: new Date().toISOString() }).eq("id", notification.id);
    return Response.json({ ok: true, delivered: messages.length, tickets });
  } catch (error) {
    console.error("Push dispatch failed", error);
    return Response.json({ error: error instanceof Error ? error.message : "Push dispatch failed" }, { status: 500 });
  }
});
