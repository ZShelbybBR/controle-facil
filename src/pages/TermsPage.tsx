import { Link } from 'react-router-dom';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-10">
      <h2 className="mb-3 text-xl font-semibold text-slate-900">{title}</h2>
      <div className="space-y-3 text-sm leading-relaxed text-slate-600">{children}</div>
    </section>
  );
}

export function TermsPage() {
  const updated = '09 de julho de 2026';

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link to="/pricing" className="flex items-center gap-2 text-lg font-bold text-slate-800">
            <span className="text-2xl">💰</span>
            ControleFácil
          </Link>
          <Link
            to="/pricing"
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
          >
            Ver planos
          </Link>
        </div>
      </header>

      {/* Content */}
      <main className="mx-auto max-w-3xl px-4 py-12 md:py-16">
        <h1 className="mb-2 text-3xl font-bold text-slate-900 md:text-4xl">
          Termos de Uso e Privacidade
        </h1>
        <p className="mb-10 text-sm text-slate-500">
          Última atualização: {updated}
        </p>

        <Section title="1. Aceitação dos Termos">
          <p>
            Ao utilizar o ControleFácil, você concorda com estes Termos de Uso e com
            nossa Política de Privacidade. Se não concordar, não utilize o aplicativo.
          </p>
          <p>
            O ControleFácil é uma ferramenta de organização financeira pessoal.
            Não somos uma instituição financeira, não guardamos dinheiro e não
            oferecemos aconselhamento financeiro profissional.
          </p>
        </Section>

        <Section title="2. Contas de Usuário">
          <p>
            Você é responsável por manter a confidencialidade de sua senha e por
            todas as atividades em sua conta.
          </p>
          <p>
            É proibido criar contas falsas, usar o app para atividades ilícitas
            ou tentar acessar contas de terceiros.
          </p>
        </Section>

        <Section title="3. Planos e Pagamentos">
          <p>
            Os planos pagos (PRO e PREMIUM) são cobrados via plataforma LastLink.
            Não há fidelidade — você pode cancelar a qualquer momento em
            Configurações.
          </p>
          <p>
            O plano anual equivale a 8 meses de desconto (33% off). Reembolsos
            seguem a política da LastLink (garantia de 7 dias).
          </p>
          <p>
            Preços podem ser alterados com aviso prévio de 30 dias.
          </p>
        </Section>

        <Section title="4. Dados que Coletamos">
          <p>
            Coletamos apenas os dados necessários para o funcionamento do app:
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>E-mail e senha (para login)</li>
            <li>Transações, categorias e carteiras que você cadastra</li>
            <li>Comprovantes que você anexa (armazenados no Supabase Storage)</li>
          </ul>
          <p className="pt-2">
            Não coletamos dados bancários, não acessamos suas contas e não
            vendemos seus dados a terceiros.
          </p>
        </Section>

        <Section title="5. Armazenamento e Segurança">
          <p>
            Seus dados são armazenados em servidores seguros (Supabase) com
            criptografia em repouso e em trânsito. Cada usuário só acessa seus
            próprios dados através de políticas de segurança (RLS).
          </p>
        </Section>

        <Section title="6. Exclusão de Conta">
          <p>
            Você pode excluir sua conta e todos os seus dados a qualquer momento
            em Configurações → Conta → Excluir. A exclusão é irreversível
            e remove transações, metas e comprovantes.
          </p>
        </Section>

        <Section title="7. Propriedade Intelectual">
          <p>
            O ControleFácil, seu código, marca e design são propriedade de
            seus criadores. É proibida a cópia ou redistribuição sem autorização.
          </p>
        </Section>

        <Section title="8. Limitação de Responsabilidade">
          <p>
            O app é fornecido "no estado em que se encontra". Não nos
            responsabilizamos por decisões financeiras tomadas com base nos dados
            exibidos. Você é o único responsável por suas finanças.
          </p>
        </Section>

        <Section title="9. Contato">
          <p>
            Dúvidas sobre estes termos? Fale conosco pelo WhatsApp:{' '}
            <a
              href="https://wa.me/5531983311367"
              target="_blank"
              rel="noopener"
              className="text-blue-600 hover:underline"
            >
              31 98331-1367
            </a>
          </p>
        </Section>

        <div className="mt-12 rounded-xl bg-slate-100 p-6 text-center text-sm text-slate-500">
          © 2026 ControleFácil. Todos os direitos reservados.
        </div>
      </main>
    </div>
  );
}
