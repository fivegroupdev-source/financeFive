import { Link } from "react-router-dom";

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="mb-10">
    <h2 className="text-xl font-display font-semibold text-foreground mb-3">{title}</h2>
    <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">{children}</div>
  </section>
);

const PrivacyPolicy = () => (
  <div className="min-h-screen bg-background">
    <div className="container max-w-3xl py-16">
      <Link to="/" className="text-sm text-primary hover:underline">
        ← Voltar
      </Link>

      <h1 className="text-3xl font-display font-bold text-foreground mt-6 mb-2">
        Política de Privacidade
      </h1>
      <p className="text-sm text-muted-foreground mb-12">
        Última atualização: 16 de dezembro de 2026
      </p>

      <Section title="1. Quem somos">
        <p>
          O Finance Five é um aplicativo de educação financeira gamificada para famílias, operado
          por <span className="font-medium text-foreground">Nelson Oliveira</span>. Esta política
          explica quais dados coletamos, por quê, e quais direitos você tem sobre eles, conforme a
          Lei Geral de Proteção de Dados (Lei 13.709/2018 — LGPD).
        </p>
      </Section>

      <Section title="2. Quais dados coletamos">
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <span className="font-medium text-foreground">Dados de cadastro:</span> nome, e-mail,
            data de nascimento e senha (a senha nunca fica acessível a nós — é armazenada de forma
            criptografada pelo provedor de autenticação).
          </li>
          <li>
            <span className="font-medium text-foreground">Dados de uso do aplicativo:</span>{" "}
            progresso no jogo, respostas de quiz, conquistas desbloqueadas, metas financeiras e
            transações/investimentos simulados que você cadastra dentro do app.
          </li>
          <li>
            <span className="font-medium text-foreground">Dados de pagamento:</span> ao assinar um
            plano, o processamento do cartão é feito inteiramente pelo nosso parceiro de
            pagamentos (Asaas); nós armazenamos apenas a bandeira do cartão e os 4 últimos
            dígitos, para referência — nunca o número completo, nem o código de segurança (CVV).
          </li>
          <li>
            <span className="font-medium text-foreground">Dados de dependentes:</span> a conta
            principal é só para maiores de 18 anos. Menores usam o app como dependentes,
            cadastrados pelo responsável legal, que consente com o uso dos dados. Eles são usados
            apenas para o funcionamento do app.
          </li>
        </ul>
      </Section>

      <Section title="3. Para que usamos seus dados">
        <ul className="list-disc pl-5 space-y-2">
          <li>Criar e manter sua conta, e permitir o login;</li>
          <li>Processar sua assinatura e liberar o acesso ao conteúdo pago;</li>
          <li>Acompanhar seu progresso educacional e mostrar estatísticas dentro do app;</li>
          <li>Cumprir obrigações legais e fiscais relacionadas à cobrança de assinaturas;</li>
          <li>Corrigir problemas técnicos e melhorar o aplicativo.</li>
        </ul>
        <p>Não vendemos nem alugamos seus dados pessoais para terceiros.</p>
      </Section>

      <Section title="4. Com quem compartilhamos dados">
        <p>Compartilhamos dados apenas com prestadores de serviço que ajudam a operar o app:</p>
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <span className="font-medium text-foreground">Supabase</span> — hospeda nosso banco de
            dados e cuida da autenticação de contas;
          </li>
          <li>
            <span className="font-medium text-foreground">Asaas</span> — processa os pagamentos de
            assinatura;
          </li>
          <li>
            <span className="font-medium text-foreground">Vercel</span> — hospeda o aplicativo na
            web.
          </li>
        </ul>
        <p>
          Esses parceiros só recebem o necessário para prestar o serviço, e têm suas próprias
          políticas de privacidade e segurança. Alguns podem armazenar dados fora do Brasil,
          observadas as garantias da LGPD.
        </p>
      </Section>

      <Section title="5. Por quanto tempo guardamos seus dados">
        <p>
          Guardamos seus dados enquanto sua conta existir. Dados de transações de pagamento podem
          ser mantidos por mais tempo quando exigido por obrigação legal ou fiscal. Se você excluir
          sua conta, seus dados de uso são removidos, respeitando os prazos de retenção legalmente
          exigidos para dados financeiros. Para pedir a exclusão, envie um e-mail para
          ne.aguiar@gmail.com.
        </p>
      </Section>

      <Section title="6. Seus direitos">
        <p>Conforme o Art. 18 da LGPD, você pode, a qualquer momento, solicitar:</p>
        <ul className="list-disc pl-5 space-y-2">
          <li>Confirmação de que tratamos seus dados, e acesso a eles;</li>
          <li>Correção de dados incompletos, desatualizados ou incorretos;</li>
          <li>Exclusão dos seus dados pessoais;</li>
          <li>Portabilidade dos seus dados a outro fornecedor de serviço;</li>
          <li>Revogação do consentimento dado.</li>
        </ul>
        <p>
          Para exercer qualquer um desses direitos, entre em contato pelo e-mail{" "}
          <span className="font-medium text-foreground">ne.aguiar@gmail.com</span>.
        </p>
      </Section>

      <Section title="7. Segurança dos dados">
        <p>
          Usamos controle de acesso a nível de banco de dados (Row Level Security) para garantir
          que cada pessoa só acesse os próprios dados, conexões criptografadas (HTTPS) em todo o
          aplicativo, e nunca armazenamos números completos de cartão de crédito ou senhas em
          texto puro.
        </p>
      </Section>

      <Section title="8. Armazenamento local no seu dispositivo">
        <p>
          O aplicativo guarda, no seu navegador, pequenas informações técnicas para o
          funcionamento (por exemplo, para manter você conectado ou lembrar qual aba você estava
          vendo). Essas informações não são usadas para publicidade.
        </p>
      </Section>

      <Section title="9. Alterações nesta política">
        <p>
          Podemos atualizar esta política de tempos em tempos. A data no topo desta página sempre
          mostra a versão mais recente.
        </p>
      </Section>

      <Section title="10. Contato">
        <p>
          Dúvidas sobre esta política ou sobre seus dados? Fale com a gente pelo e-mail{" "}
          <span className="font-medium text-foreground">ne.aguiar@gmail.com</span>.
        </p>
      </Section>
    </div>
  </div>
);

export default PrivacyPolicy;