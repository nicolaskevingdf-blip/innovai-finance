// Servidor falso da API da Anthropic para testes E2E (sem custo, sem chave real).
// Uso: node e2e/mock-anthropic.mjs  →  inicie o app com ANTHROPIC_API_KEY=teste ANTHROPIC_BASE_URL=http://127.0.0.1:4010
import http from "node:http";
const nota = {
  is_financial_document: true, document_type: "nfce", merchant_name: "Supermercado XYZ", cnpj: "11.222.333/0001-81", date: null, time: "14:32",
  total: 187.42, discount: null, taxes: 12.5, number: "123", series: "1", access_key: null, payment_method: "debit", installments: null,
  items: [{ description: "Arroz 5kg", quantity: 1, unit_price: 30, total: 30 }, { description: "Carne", quantity: 1, unit_price: 120, total: 120 }, { description: "Leite", quantity: 6, unit_price: 6.24, total: 37.42 }],
  category: "Mercado", confidence: { total: "high", date: "low", merchant: "high" },
};
http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const j = JSON.parse(body || "{}");
    const blocks = (j.messages?.[0]?.content ?? []).map((b) => b.type);
    console.log(JSON.stringify({ path: req.url, model: j.model, blocks, schema: !!j.output_config?.format }));
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ id: "msg_mock", type: "message", role: "assistant", model: j.model, content: [{ type: "text", text: JSON.stringify(nota) }], stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 1500, output_tokens: 300 } }));
  });
}).listen(4010, "127.0.0.1", () => console.log("mock anthropic on 4010"));
