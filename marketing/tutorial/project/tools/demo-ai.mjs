// Servidor local que responde no lugar da API de IA durante a GRAVAÇÃO do tutorial.
// Devolve exatamente os dados impressos no cupom fictício de demonstração (assets/demo-cupom.png),
// para que a tela de conferência mostre o que está no documento. Não é usado em produção.
// Uso: node tools/demo-ai.mjs  →  app com ANTHROPIC_API_KEY=demo ANTHROPIC_BASE_URL=http://127.0.0.1:4010
import http from "node:http";
const today = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
const CUPOM = {
  is_financial_document: true, document_type: "nfce", movement: "purchase", merchant_name: "Mercado Bom Preço", cnpj: "", date: today, time: "18:42", due_date: "",
  total: 148.9, discount: null, taxes: null, number: "004512", series: "1", access_key: "", payment_method: "debit", installments: null, payer_name: "", payee_name: "",
  items: [
    { description: "Arroz tipo 1 5kg", quantity: 1, unit_price: 27.9, total: 27.9 },
    { description: "Feijão carioca 1kg", quantity: 2, unit_price: 8.5, total: 17 },
    { description: "Café torrado 500g", quantity: 1, unit_price: 19.9, total: 19.9 },
    { description: "Leite integral 1L", quantity: 6, unit_price: 5.35, total: 32.1 },
    { description: "Frutas e verduras", quantity: 1, unit_price: 52, total: 52 },
  ],
  category: "Mercado", confidence: { total: "high", date: "high", merchant: "high" },
};
http.createServer((req, res) => {
  let body = ""; req.on("data", (c) => (body += c));
  req.on("end", () => {
    const j = JSON.parse(body || "{}");
    const isDoc = !!j.output_config?.format?.schema?.properties?.is_financial_document;
    console.log(JSON.stringify({ path: req.url, doc: isDoc }));
    const out = isDoc ? CUPOM : { type: null, amount: null, date: today, description: "", category: null, payment_method: null, installments: null };
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ id: "msg_demo", type: "message", role: "assistant", model: j.model, content: [{ type: "text", text: JSON.stringify(out) }], stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } }));
  });
}).listen(4010, "127.0.0.1", () => console.log("demo-ai on 4010"));
