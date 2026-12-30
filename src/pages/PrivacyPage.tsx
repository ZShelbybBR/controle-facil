import { Link } from 'react-router-dom';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-10">
      <h2 className="mb-3 text-xl font-semibold text-slate-900">{title}</h2>
      <div className="space-y-3 text-sm leading-relaxed text-slate-600">{children}</div>
    </section>
  );
}

export function PrivacyPage() {
  const updated = '14 de julho de 2026';

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link to="/pricing" className="flex items-center gap-2 text-lg font-bold text-slate-800">
            <span>💰</span> ControleFácil
          </Link>
          <nav className="flex items-center gap-4 text-sm font-medium text-slate-600">
            <Link to="/terms" className="hover:text-slate-900">Termos</Link>
            <Link to="/login" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700">
              Entrar
            </Link>
          </nav>
        </div>
      </header>

      {/* Content */}
      <main className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="mb-2 text-3xl font-bold text-slate-900">Política de Privacidade</h1>
        <p className="mb-10 text-sm text-slate-500">Última atualização: {updated}</p>

        <Section title="1. Informações que Coletamos">
          <p>
            Coletamos as seguintes informações quando você utiliza o ControleFácil:
          </p>
          <ul className="list-disc pl-6 space-y-1">
            <li><strong>Informações da conta:</strong> nome, email e foto de perfil (quando você faz login com Google ou cria uma conta).</li>
            <li><strong>Dados financeiros:</strong> valores, descrições, categorias, carteiras e datas das suas transações financeiras.</li>
            <li><strong>Comprovantes:</strong> imagens de recibos e comprovantes que você optar por anexar às transações.</li>
            <li><strong>Dados de uso:</strong> informações anônimas sobre como você interage com o aplicativo.</li>
          </ul>
        </Section>

        <Section title="2. Como Usamos Seus Dados">
          <p>Seus dados são utilizados exclusivamente para:</p>
          <ul className="list-disc pl-6 space-y-1">
            <li>Exibir e gerenciar seu controle financeiro dentro do aplicativo</li>
            <li>Gerar relatórios e gráficos das suas finanças</li>
            <li>Realizar backup no Google Drive (somente quando você solicitar)</li>
            <li>Melhorar a experiência do aplicativo</li>
          </ul>
        </Section>

        <Section title="3. Armazenamento e Segurança">
          <p>
            Seus dados são armazenados com segurança no Supabase (banco de dados criptografado) e no Google Drive (quando você opta pelo backup).
            Utilizamos criptografia em trânsito (HTTPS) e em repouso para proteger suas informações.
          </p>
        </Section>

        <Section title="4. Compartilhamento de Dados">
          <p>
            <strong>Não compartilhamos</strong> seus dados financeiros com terceiros. As únicas integrações com serviços externos são:
          </p>
          <ul className="list-disc pl-6 space-y-1">
            <li><strong>Supabase</strong> — para autenticação e armazenamento dos dados</li>
            <li><strong>Google Drive</strong> — para backup, <strong>apenas quando você autorizar</strong></li>
            <li><strong>Resend</strong> — para envio de emails transacionais (boas-vindas, confirmação de pagamento)</li>
          </ul>
        </Section>

        <Section title="5. Seus Direitos">
          <p>Você pode, a qualquer momento:</p>
          <ul className="list-disc pl-6 space-y-1">
            <li>Solicitar a exclusão da sua conta e de todos os seus dados</li>
            <li>Exportar seus dados em formato CSV</li>
            <li>Revogar o acesso do Google Drive a qualquer momento pelas configurações da sua conta Google</li>
          </ul>
        </Section>

        <Section title="6. Contato">
          <p>
            Para questões sobre privacidade ou para solicitar exclusão de dados, entre em contato pelo email:{' '}
            <a href="mailto:contato@conrolefacil.sbs" className="text-blue-600 hover:underline">contato@conrolefacil.sbs</a>
          </p>
        </Section>

        <Section title="7. Alterações nesta Política">
          <p>
            Esta política pode ser atualizada periodicamente. Recomendamos revisá-la regularmente.
            O uso continuado do aplicativo após alterações constitui aceitação da política revisada.
          </p>
        </Section>
      </main>

      {/* Footer */}
      <footer className="border-t bg-white py-8 text-center text-sm text-slate-500">
        <p>ControleFácil © {new Date().getFullYear()}</p>
      </footer>
    </div>
  );
}
