import { NextResponse, type NextRequest } from "next/server";
import { verifySignature } from "@/lib/billing/mercadopago";
import { processPayment } from "@/lib/billing/apply";

export const dynamic = "force-dynamic";

/** Notificações do Mercado Pago. Só o tipo "payment" interessa; o pagamento é relido na API antes de valer. */
export async function POST(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  let body: { type?: string; action?: string; data?: { id?: string | number } } = {};
  try { body = await req.json(); } catch { /* notificações antigas vêm só na URL */ }
  const type = body.type ?? q.get("type") ?? q.get("topic");
  const id = String(body.data?.id ?? q.get("data.id") ?? q.get("id") ?? "");
  if (type !== "payment" || !id) return NextResponse.json({ ok: true, ignored: true });
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  if (secret && !verifySignature({ signature: req.headers.get("x-signature"), requestId: req.headers.get("x-request-id"), dataId: q.get("data.id") ?? id, secret })) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const r = await processPayment(id);
  // 200 mesmo quando ignorado, para o Mercado Pago não reenviar sem fim; erro temporário pede reenvio.
  return NextResponse.json({ ok: true }, { status: r.result === "fetch_failed" || r.result === "apply_failed" ? 500 : 200 });
}
