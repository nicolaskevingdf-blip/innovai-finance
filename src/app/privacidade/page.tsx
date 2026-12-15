import Link from "next/link";
import { Contact, LegalPage } from "@/components/legal";
import { SELLER } from "@/lib/seller";

export const metadata = { title: "Política de privacidade" };

export default function Page() {
  return (
    <LegalPage title="Política de privacidade">
      <p>Esta política explica quais dados pessoais o Innovai Finance trata, para quê, com quem compartilha e quais são os seus direitos, conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018, LGPD).</p>

      <h2>Quem é o controlador</h2>
      <p>{SELLER.name ? <>{SELLER.name}{SELLER.doc ? `, ${SELLER.doc}` : ""}</> : "O responsável pelo Innovai Finance identificado no rodapé"}. Contato para assuntos de privacidade (encarregado): <Contact />.</p>

      <h2>Quais dados tratamos</h2>
      <ul>
        <li><b className="text-fg">Cadastro:</b> nome, e-mail e senha (guardada só como código criptográfico, nunca em texto).</li>
        <li><b className="text-fg">Dados que você registra:</b> contas, lançamentos, cartões, metas, dívidas, contatos, categorias e documentos ou fotos de notas que você enviar.</li>
        <li><b className="text-fg">Respostas opcionais do início:</b> como faixa de renda e objetivos. Você pode responder “prefiro não informar”.</li>
        <li><b className="text-fg">Pagamento:</b> plano, valor, situação e forma do pagamento. Os dados do cartão ou do Pix ficam com o Mercado Pago; nós não os recebemos.</li>
        <li><b className="text-fg">Indicação:</b> se você criou a conta pelo link de alguém, guardamos quem indicou. Quem indicou vê apenas o seu primeiro nome, o mês do cadastro e se você é assinante, nunca o seu e-mail nem os seus dados financeiros. Se a pessoa for parceira comissionada da Innovai, ela também vê o total da comissão, calculada sobre a soma das assinaturas de todos os seus indicados.</li>
        <li><b className="text-fg">Registros de acesso:</b> endereço IP e data e hora de cada entrada, exigidos pelo Marco Civil da Internet.</li>
      </ul>
      <p>Não coletamos CPF de usuários, localização, contatos do celular nem dados para publicidade.</p>

      <h2>Para que usamos e com qual base legal</h2>
      <ul>
        <li>Prestar o serviço que você contratou (calcular saldos, relatórios, projeções, ler notas): <em>execução de contrato</em> (art. 7º, V).</li>
        <li>Cobrar e emitir comprovantes do plano: <em>execução de contrato</em> e <em>obrigações legais</em>.</li>
        <li>Registrar indicações e calcular a comissão de parceiros: <em>legítimo interesse</em> (art. 7º, IX), mostrando a quem indicou só o mínimo descrito acima.</li>
        <li>Guardar registros de acesso por 6 meses: <em>cumprimento de obrigação legal</em> (Marco Civil, art. 15).</li>
        <li>Segurança, prevenção a fraudes e mensagens sobre a sua conta (confirmação de e-mail, senha, vencimento do plano): <em>legítimo interesse</em> e <em>execução de contrato</em>.</li>
      </ul>
      <p>Não vendemos seus dados e não os usamos para anúncios.</p>

      <h2>Com quem compartilhamos</h2>
      <p>Somente com fornecedores necessários para o serviço funcionar, que tratam os dados em nosso nome:</p>
      <ul>
        <li><b className="text-fg">Supabase</b>: banco de dados, login e armazenamento de documentos.</li>
        <li><b className="text-fg">Vercel</b>: hospedagem do site e do aplicativo.</li>
        <li><b className="text-fg">Anthropic (Claude)</b>: inteligência artificial. Quando você usa a Caixa de Entrada ou as perguntas com IA, o texto, a foto ou o documento enviado e as informações necessárias do ambiente (como nomes de categorias e contas) são enviados para gerar a sugestão. A IA não grava nada sem a sua confirmação.</li>
        <li><b className="text-fg">Mercado Pago</b>: processamento dos pagamentos.</li>
        <li><b className="text-fg">Provedor de e-mail</b>: envio de e-mails de confirmação e de conta.</li>
      </ul>
      <p>O ditado por voz usa o reconhecimento de fala do seu navegador ou celular (Google ou Apple, conforme o aparelho), conforme as regras desses fornecedores.</p>
      <p>Alguns desses fornecedores processam dados fora do Brasil. Nesses casos, a transferência é feita para a execução do contrato com você (LGPD, art. 33, V) e com fornecedores que adotam medidas de segurança compatíveis. Também podemos compartilhar dados quando exigido por lei ou ordem judicial.</p>

      <h2>Por quanto tempo guardamos</h2>
      <ul>
        <li>Dados da conta e financeiros: enquanto a conta existir. Ao excluir a conta, eles são apagados.</li>
        <li>Registros de acesso: 6 meses, mesmo após a exclusão da conta (obrigação legal).</li>
        <li>Registros de pagamento: pelo prazo exigido pela legislação fiscal e de consumo.</li>
      </ul>

      <h2>Seus direitos</h2>
      <p>Você pode, a qualquer momento: confirmar se tratamos seus dados, acessá-los, corrigi-los, levá-los para outro serviço, pedir a exclusão, saber com quem compartilhamos e revogar consentimentos (LGPD, art. 18). Em <Link href="/conta" className="text-fg underline">Minha conta</Link> você exporta todos os seus dados e exclui a conta sozinho. Para os demais pedidos, escreva para <Contact />. Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).</p>

      <h2>Segurança</h2>
      <p>Conexões criptografadas (HTTPS), senhas protegidas, documentos em armazenamento privado e isolamento de cada ambiente no banco de dados: pessoas de um ambiente não acessam dados de outro sem convite. Em caso de incidente de segurança relevante, avisaremos você e a ANPD.</p>

      <h2>Cookies</h2>
      <p>Usamos apenas cookies próprios: o de login e, se você chegou por um link de indicação, o que guarda quem indicou. Veja a <Link href="/cookies" className="text-fg underline">política de cookies</Link>.</p>

      <h2>Idade mínima</h2>
      <p>O Innovai Finance é destinado a maiores de 18 anos.</p>

      <h2>Mudanças nesta política</h2>
      <p>Se mudarmos algo importante, avisaremos pelo aplicativo ou por e-mail antes de a mudança valer.</p>
    </LegalPage>
  );
}
