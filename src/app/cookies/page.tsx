import { Contact, LegalPage } from "@/components/legal";

export const metadata = { title: "Política de cookies" };

export default function Page() {
  return (
    <LegalPage title="Política de cookies">
      <p>Cookies são pequenos arquivos que o site guarda no seu navegador. O Innovai Finance usa <b className="text-fg">apenas cookies próprios e necessários</b>: o de login, sem o qual o app não funciona, e o de indicação, só quando você abre um link de indicação. Você pode apagá-los nas configurações do navegador (apagar o de login desconecta você).</p>

      <h2>O que usamos</h2>
      <ul>
        <li><b className="text-fg">Sessão de login</b> (cookies que começam com <code>sb-</code>): mantêm você conectado com segurança. Expiram quando você sai ou depois de um período sem uso.</li>
        <li><b className="text-fg">Indicação</b> (<code>innovai_ref</code>): criado só quando você abre o link de indicação de alguém. Guarda o código dessa pessoa por até 30 dias para, se você criar uma conta, registrar quem indicou. Não identifica você nem acompanha o que você faz em outros sites.</li>
        <li><b className="text-fg">Funcionamento offline</b> (cache do aplicativo instalado): guarda telas e arquivos do app para abrir mais rápido e sem internet. Não guarda seus lançamentos fora da sua conta.</li>
        <li><b className="text-fg">Preferências locais</b>: por exemplo, se você já fechou um aviso. Ficam só no seu aparelho.</li>
      </ul>

      <h2>O que não usamos</h2>
      <p>Não usamos cookies de publicidade, de redes sociais, de rastreamento entre sites nem ferramentas de análise de comportamento (como Google Analytics ou pixels de anúncios). Não há vídeos ou conteúdos incorporados de terceiros: os vídeos do guia ficam no nosso próprio servidor.</p>
      <p>Se um dia passarmos a usar cookies não essenciais, vamos pedir o seu consentimento antes.</p>

      <h2>Dúvidas</h2>
      <p>Escreva para <Contact />.</p>
    </LegalPage>
  );
}
