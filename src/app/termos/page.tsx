import Link from "next/link";
export const metadata = { title: "Termos de uso" };

/** Identificação do fornecedor (Decreto 7.962/2013). Preenchida pelas variáveis SELLER_NAME, SELLER_DOC e SUPPORT_EMAIL. */
const seller = { name: process.env.SELLER_NAME, doc: process.env.SELLER_DOC, email: process.env.SUPPORT_EMAIL };

export default function Page() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-12 text-[15px] leading-relaxed text-muted">
      <Link href="/" className="text-[13px] text-faint">← Innovai Finance</Link>
      <h1 className="mt-6 text-2xl font-semibold text-fg">Termos de uso</h1>
      <p className="mt-2 rounded-xl border border-warn/25 bg-warn-soft px-4 py-3 text-[13.5px] text-warn">Rascunho técnico — deve ser revisado por assessoria jurídica.</p>
      <p className="mt-6">A Innovai Finance é uma ferramenta de organização financeira. Indicadores como “resultado estimado”, “saldo previsto” e projeções são calculados a partir dos dados registrados por você e não substituem contabilidade, assessoria fiscal ou recomendação de investimentos.</p>

      <h2 className="mt-8 text-[17px] font-semibold text-fg">Planos e pagamentos</h2>
      <p className="mt-2">Novos ambientes têm 14 dias de teste com os recursos do plano pago, sem cobrança e sem cartão. Depois, você pode continuar no plano grátis ou pagar por um período de 1 mês ou 1 ano, com Pix ou cartão, pelo Mercado Pago. Os preços vigentes estão em <Link href="/precos" className="underline">/precos</Link>.</p>
      <p className="mt-3">Não há renovação automática: ao fim do período pago (com 3 dias de tolerância), o ambiente volta ao plano grátis até ser renovado. Nenhum dado é apagado por falta de pagamento.</p>
      <p className="mt-3">O preço do Plano Fundador fica garantido enquanto o ambiente mantiver o plano pago. Reajustes de preço serão comunicados com antecedência e só valem para períodos pagos depois do aviso.</p>

      <h2 className="mt-8 text-[17px] font-semibold text-fg">Desistência e reembolso</h2>
      <p className="mt-2">Você pode desistir em até 7 dias após o pagamento e receber o valor integral de volta (Código de Defesa do Consumidor, art. 49). Basta pedir pelo e-mail de suporte abaixo. Após esse prazo, o período já pago continua válido até o fim.</p>

      <h2 className="mt-8 text-[17px] font-semibold text-fg">Quem oferece o serviço</h2>
      {seller.name ? (
        <p className="mt-2">{seller.name}{seller.doc ? ` · ${seller.doc}` : ""}{seller.email ? <> · <a href={`mailto:${seller.email}`} className="underline">{seller.email}</a></> : null}</p>
      ) : (
        <p className="mt-2 text-faint">Identificação do fornecedor em atualização.</p>
      )}
    </main>
  );
}
