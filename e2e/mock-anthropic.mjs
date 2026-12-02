// Servidor falso da API da Anthropic para testes E2E (sem custo, sem chave real).
// Uso: node e2e/mock-anthropic.mjs  →  inicie o app com ANTHROPIC_API_KEY=teste ANTHROPIC_BASE_URL=http://127.0.0.1:4010
// Documentos: a resposta depende de um marcador no próprio arquivo de teste (MOCK:PIX, MOCK:BOLETO, MOCK:POSTO, MOCK:FALHA).
import http from "node:http";
const doc = (p) => ({
  is_financial_document: true, document_type: "nfce", movement: "purchase", merchant_name: "Supermercado XYZ", cnpj: "11.222.333/0001-81", date: "", time: "14:32", due_date: "",
  total: 187.42, discount: null, taxes: 12.5, number: "123", series: "1", access_key: "", payment_method: "debit", installments: null, payer_name: "", payee_name: "",
  items: [{ description: "Arroz 5kg", quantity: 1, unit_price: 30, total: 30 }, { description: "Carne", quantity: 1, unit_price: 120, total: 120 }, { description: "Leite", quantity: 6, unit_price: 6.24, total: 37.42 }],
  category: "Mercado", confidence: { total: "high", date: "low", merchant: "high" }, ...p,
});
// datas no fuso de Brasília (igual ao app e ao extrato de teste), para não falhar perto da meia-noite UTC
const BRT = Date.now() - 3 * 3600000;
const today = new Date(BRT).toISOString().slice(0, 10);
const due = new Date(BRT + 10 * 86400000).toISOString().slice(0, 10);
const DOCS = {
  PIX: doc({ document_type: "comprovante_pix", movement: "transfer", merchant_name: "Oficina do Zé", cnpj: null, date: today, total: 350, number: null, series: null, payment_method: "pix", payer_name: "Teste E2E", payee_name: "Oficina do Zé", items: [], category: null, confidence: { total: "high", date: "high", merchant: "high" } }),
  BOLETO: doc({ document_type: "boleto", movement: "bill", merchant_name: "Energia Elétrica SA", cnpj: null, date: today, due_date: due, total: 210.55, number: null, series: null, payment_method: "boleto", items: [], category: null, confidence: { total: "high", date: "high", merchant: "high" } }),
  POSTO: doc({ merchant_name: "Posto Shell Centro", cnpj: null, date: today, total: 120, number: "77", items: [], payment_method: "debit", category: "Transporte", confidence: { total: "high", date: "high", merchant: "high" } }),
};
let calls = 0;
http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    calls++;
    const j = JSON.parse(body || "{}");
    const content = j.messages?.at(-1)?.content;
    const blocks = Array.isArray(content) ? content : [];
    const raw = blocks.filter((b) => b.source?.data).map((b) => Buffer.from(b.source.data, "base64").toString("latin1")).join("");
    const marker = raw.match(/MOCK:(\w+)/)?.[1];
    const isDoc = !!j.output_config?.format?.schema?.properties?.is_financial_document;
    console.log(JSON.stringify({ n: calls, path: req.url, model: j.model, doc: isDoc, marker: marker ?? null }));
    // Igual à API real: restrições não suportadas no esquema de saída estruturada geram 400
    const schemaText = JSON.stringify(j.output_config?.format?.schema ?? {});
    const bad = schemaText.match(/"(maxItems|minItems|minimum|maximum|multipleOf|minLength|maxLength)"/);
    // a API real também recusa enum junto com type em lista (ex.: ["string","null"]); o certo é anyOf
    const mixed = (o) => o && typeof o === "object" && (Array.isArray(o.type) && Array.isArray(o.enum) || Object.values(o).some(mixed));
    if (!bad && mixed(j.output_config?.format?.schema)) { res.writeHead(400, { "content-type": "application/json" }); res.end(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: "output_config.format.schema: Invalid schema: Enum value does not match declared type" } })); return; }
    // e limita a 16 os campos com união de tipos (type em lista ou anyOf)
    const unions = (o) => !o || typeof o !== "object" ? 0 : (Array.isArray(o.type) || Array.isArray(o.anyOf) ? 1 : 0) + Object.values(o).reduce((n, v) => n + unions(v), 0);
    const nUnions = unions(j.output_config?.format?.schema);
    if (nUnions > 16) { res.writeHead(400, { "content-type": "application/json" }); res.end(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: `Schemas contains too many parameters with union types ${nUnions}` } })); return; }
    if (bad) { res.writeHead(400, { "content-type": "application/json" }); res.end(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: `output_config.format.schema: '${bad[1]}' is not supported` } })); return; }
    if (marker === "FALHA") { res.writeHead(500, { "content-type": "application/json" }); res.end(JSON.stringify({ type: "error", error: { type: "api_error", message: "mock" } })); return; }
    // texto livre: devolve campos nulos (o app usa a interpretação local, que é o que se quer testar)
    const out = isDoc ? (DOCS[marker] ?? doc({})) : { type: null, amount: null, date: today, description: "", category: null, payment_method: null, installments: null };
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ id: "msg_mock", type: "message", role: "assistant", model: j.model, content: [{ type: "text", text: JSON.stringify(out) }], stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 1500, output_tokens: 300 } }));
  });
}).listen(4010, "127.0.0.1", () => console.log("mock anthropic on 4010"));
