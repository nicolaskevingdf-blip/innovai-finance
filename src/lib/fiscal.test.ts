import { describe, expect, it } from "vitest";
import { accessKeyDV, isValidCnpj, itemsNote, keyFromQr, normalizeExtraction, parseAccessKey, type RawExtraction } from "./fiscal";

// Chave montada para teste: UF 43, 2611, CNPJ válido 11.222.333/0001-81, modelo 65, série 1, nº 123, tpEmis 1, cNF 12345678
const base43 = "43" + "2611" + "11222333000181" + "65" + "001" + "000000123" + "1" + "12345678";
const KEY = base43 + accessKeyDV(base43);
const raw = (o: Partial<RawExtraction> = {}): RawExtraction => ({
  is_financial_document: true, document_type: "nfce", merchant_name: "Supermercado XYZ", cnpj: "11.222.333/0001-81", date: "2026-11-28", time: "14:32",
  total: 187.42, discount: null, taxes: 12.5, number: "123", series: "1", access_key: null, payment_method: "credit", installments: null,
  items: [{ description: "Arroz", quantity: 1, unit_price: 30, total: 30 }, { description: "Carne", quantity: 1, unit_price: 157.42, total: 157.42 }],
  category: "Mercado", confidence: { total: "high", date: "high", merchant: "high" }, ...o,
});
const ctx = { today: "2026-11-29", categoryNames: ["Mercado", "Transporte"] };

describe("documentos fiscais", () => {
  it("chave de acesso: DV, CNPJ, mês, série e número", () => {
    const k = parseAccessKey(KEY)!;
    expect(k.valid).toBe(true);
    expect([k.uf, k.year, k.month, k.cnpj, k.model, k.series, k.number]).toEqual(["43", 2026, 11, "11222333000181", "65", "1", "123"]);
    expect(parseAccessKey(KEY.slice(0, 43) + ((Number(KEY[43]) + 1) % 10))!.valid).toBe(false);
    expect(parseAccessKey("123")).toBeNull();
  });
  it("extrai a chave do QR Code da NFC-e", () => {
    expect(keyFromQr(`https://www.sefaz.rs.gov.br/NFCE/NFCE-COM.aspx?p=${KEY}|2|1|1|ABC123`)).toBe(KEY);
    expect(keyFromQr("texto qualquer")).toBeNull();
  });
  it("CNPJ numérico e alfanumérico", () => {
    expect(isValidCnpj("11.222.333/0001-81")).toBe(true);
    expect(isValidCnpj("11.222.333/0001-80")).toBe(false);
    expect(isValidCnpj("00000000000000")).toBe(false);
    expect(isValidCnpj("12.ABC.345/01DE-35")).toBe(true); // exemplo do formato alfanumérico
  });
  it("leitura boa vira sugestão completa, sem campos de baixa confiança obrigatórios", () => {
    const s = normalizeExtraction(raw(), ctx);
    expect(s.amountCents).toBe(18742);
    expect(s.date).toBe("2026-11-28");
    expect(s.categoryName).toBe("Mercado");
    expect(s.paymentMethod).toBe("credit");
    expect(s.low).toEqual([]);
    expect(itemsNote(s.items)).toBe("Itens: Arroz, Carne.");
  });
  it("não inventa: valor ausente, data futura, CNPJ inválido e categoria fora da lista são descartados", () => {
    const s = normalizeExtraction(raw({ total: null, date: "2027-05-01", cnpj: "11.111.111/1111-11", category: "Categoria inventada", payment_method: "cheque" }), ctx);
    expect([s.amountCents, s.date, s.cnpj, s.categoryName, s.paymentMethod]).toEqual([null, null, null, null, null]);
    expect(s.low).toEqual(expect.arrayContaining(["amount", "date", "category", "payment"]));
  });
  it("soma dos itens divergente marca o valor para conferência", () => {
    const s = normalizeExtraction(raw({ total: 300 }), ctx);
    expect(s.low).toContain("amount");
    expect(s.warnings.join(" ")).toMatch(/soma dos itens/);
  });
  it("chave do QR prevalece e confere a data com o mês da chave", () => {
    const s = normalizeExtraction(raw({ cnpj: null, number: null, date: "2026-10-30" }), { ...ctx, qrKey: KEY });
    expect([s.accessKey, s.cnpj, s.number, s.series]).toEqual([KEY, "11222333000181", "123", "1"]);
    expect(s.low).toContain("date");
  });
  it("chave impressa com dígito errado é ignorada", () => {
    const s = normalizeExtraction(raw({ access_key: KEY.slice(0, 43) + "9".replace(KEY[43], "8") }), ctx);
    expect(s.accessKey === null || s.accessKey === KEY).toBe(true);
  });
});
