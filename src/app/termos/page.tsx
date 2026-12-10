import Link from "next/link";
import { Contact, LegalPage } from "@/components/legal";
import { SELLER } from "@/lib/seller";

export const metadata = { title: "Termos de uso" };

export default function Page() {
  return (
    <LegalPage title="Termos de uso">
      <p>Ao criar uma conta no Innovai Finance você concorda com estes termos e com a <Link href="/privacidade" className="text-fg underline">política de privacidade</Link>.</p>

      <h2>Quem oferece o serviço</h2>
      <p>{SELLER.name ? <>{SELLER.name}{SELLER.doc ? ` · ${SELLER.doc}` : ""}{SELLER.address ? ` · ${SELLER.address}` : ""}</> : "Identificação do fornecedor no rodapé desta página"}. Atendimento: <Contact />.</p>

      <h2>O que é o Innovai Finance</h2>
      <p>Uma ferramenta de organização financeira para pessoas e pequenas empresas. Saldos previstos, projeções, “resultado estimado” e sugestões são calculados a partir dos dados que você registra e <b className="text-fg">não substituem</b> contabilidade, assessoria fiscal, jurídica ou recomendação de investimentos. O Innovai não é banco, não movimenta seu dinheiro e não acessa suas contas bancárias.</p>

      <h2>Inteligência artificial</h2>
      <p>A leitura de notas, textos e áudios e as respostas da IA podem conter erros. Por isso nada é gravado sem a sua revisão e confirmação. Confira sempre valores e datas antes de confirmar.</p>

      <h2>Sua conta</h2>
      <ul>
        <li>É preciso ter 18 anos ou mais.</li>
        <li>Você é responsável pelas informações que registra, por manter sua senha em segredo e pelos acessos de quem você convidar para os seus ambientes.</li>
        <li>Não é permitido usar o serviço para atividades ilegais, tentar acessar dados de outras pessoas, sobrecarregar ou copiar o sistema.</li>
        <li>Podemos suspender contas que violem estes termos, avisando o motivo sempre que possível.</li>
      </ul>

      <h2>Planos e pagamentos</h2>
      <p>Novos ambientes têm 14 dias de teste com os recursos do plano pago, sem cobrança e sem cartão. Depois, você pode continuar no plano grátis ou pagar por 1 mês ou 1 ano, com Pix ou cartão, pelo Mercado Pago. Os preços vigentes estão em <Link href="/precos" className="text-fg underline">Preços</Link>.</p>
      <p>Não há renovação automática: ao fim do período pago (com 3 dias de tolerância), o ambiente volta ao plano grátis até ser renovado. Nenhum dado é apagado por falta de pagamento.</p>
      <p>O preço do Plano Fundador fica garantido enquanto o ambiente mantiver o plano pago. Reajustes serão avisados com antecedência e só valem para períodos pagos depois do aviso.</p>

      <h2>Desistência e reembolso</h2>
      <p>Você pode desistir em até 7 dias após o pagamento e receber o valor integral (CDC, art. 49). Detalhes na <Link href="/reembolso" className="text-fg underline">política de reembolso</Link>.</p>

      <h2>Seus dados</h2>
      <p>Os dados que você registra são seus. Você pode exportá-los ou excluir a conta a qualquer momento em <Link href="/conta" className="text-fg underline">Minha conta</Link>.</p>

      <h2>Disponibilidade</h2>
      <p>Trabalhamos para manter o serviço sempre no ar, mas podem ocorrer interrupções para manutenção ou por falhas de fornecedores. Avisaremos manutenções programadas sempre que possível.</p>

      <h2>Propriedade intelectual</h2>
      <p>A marca, o código, o visual e os vídeos do Innovai Finance pertencem ao seu titular. O uso do serviço não transfere esses direitos.</p>

      <h2>Mudanças e lei aplicável</h2>
      <p>Se alterarmos estes termos de forma relevante, avisaremos com antecedência pelo aplicativo ou por e-mail. Aplicam-se as leis brasileiras, incluindo o Código de Defesa do Consumidor. Fica eleito o foro do domicílio do consumidor.</p>
    </LegalPage>
  );
}
