import Link from "next/link";
import { Contact, LegalPage } from "@/components/legal";

export const metadata = { title: "Política de reembolso" };

export default function Page() {
  return (
    <LegalPage title="Política de reembolso">
      <h2>Direito de desistência: 7 dias</h2>
      <p>Você pode desistir de qualquer pagamento em até <b className="text-fg">7 dias corridos</b> a partir da data do pagamento, sem precisar dar motivo, e receber o valor integral de volta (Código de Defesa do Consumidor, art. 49).</p>

      <h2>Como pedir</h2>
      <ul>
        <li>Escreva para <Contact /> com o e-mail da sua conta e, se tiver, o número do pagamento (aparece em <em>Meu plano</em>).</li>
        <li>Respondemos em até 2 dias úteis.</li>
      </ul>

      <h2>Como o dinheiro volta</h2>
      <ul>
        <li><b className="text-fg">Pix:</b> devolvido para a mesma conta de origem, em geral no mesmo dia em que aprovamos o pedido.</li>
        <li><b className="text-fg">Cartão de crédito:</b> estornado pelo Mercado Pago; aparece na fatura atual ou na seguinte, conforme o banco emissor.</li>
      </ul>
      <p>Com o reembolso, o período correspondente ao pagamento é cancelado na hora, sem a tolerância de 3 dias, e o ambiente volta ao plano anterior (ou ao grátis). Nenhum dado é apagado.</p>

      <h2>Depois de 7 dias</h2>
      <p>O período já pago continua valendo até o fim e não há renovação automática: você não será cobrado de novo sem pagar por conta própria. Em caso de cobrança indevida ou falha do serviço que impeça o uso, analisamos o reembolso proporcional em qualquer momento.</p>

      <p className="!mt-8 text-[13px]">Veja também os <Link href="/termos" className="underline">Termos de uso</Link> e os <Link href="/precos" className="underline">preços</Link>.</p>
    </LegalPage>
  );
}
