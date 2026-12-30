import { useState } from 'react';
import { useAuth, supabase } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Cloud, CheckCircle2, AlertCircle, Loader2, ExternalLink } from 'lucide-react';
import {
  ensureDriveFolder,
  uploadToDrive,
  convertTransactionsToCSV,
} from '@/lib/drive';

export function BackupSection() {
  const { user } = useAuth();
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error' | 'no_drive'>('idle');
  const [message, setMessage] = useState('');
  const [driveUrl, setDriveUrl] = useState('');

  async function handleBackup() {
    setStatus('loading');
    setMessage('Preparando backup...');

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.provider_token) {
        setStatus('no_drive');
        setMessage('Você precisa estar logado com Google e permitir acesso ao Drive.');
        return;
      }

      setMessage('Buscando suas transações...');

      const { data: transactions } = await supabase
        .from('transactions')
        .select('*, category:categories(*), wallet:wallets(*)')
        .order('date', { ascending: false });

      if (!transactions?.length) {
        setStatus('error');
        setMessage('Nenhuma transação encontrada para backup.');
        return;
      }

      setMessage(`Gerando CSV com ${transactions.length} transações...`);

      const csv = convertTransactionsToCSV(transactions);
      const csvBlob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });

      setMessage('Conectando ao Google Drive...');

      const folderId = await ensureDriveFolder(supabase);
      if (!folderId) throw new Error('Não foi possível criar pasta no Drive');

      setMessage('Enviando arquivo para o Drive...');

      const dateStr = new Date().toLocaleDateString('pt-BR').replace(/\//g, '-');
      const result = await uploadToDrive(
        supabase,
        `ControleFácil_${dateStr}.csv`,
        csvBlob,
        'text/csv',
        folderId
      );

      if (!result) throw new Error('Falha ao enviar para o Drive');

      const receipts = transactions.filter(t => t.receipt_url);
      let receiptsUploaded = 0;

      if (receipts.length > 0) {
        setMessage(`Enviando ${receipts.length} comprovante(s)...`);

        for (const t of receipts.slice(0, 10)) {
          try {
            const resp = await fetch(t.receipt_url);
            const blob = await resp.blob();
            const ext = t.receipt_url.split('.').pop()?.split('?')[0] || 'jpg';
            const name = `${t.description || 'comprovante'}_${new Date(t.date).toLocaleDateString('pt-BR').replace(/\//g, '-')}.${ext}`;

            await uploadToDrive(supabase, name, blob, blob.type, folderId);
            receiptsUploaded++;
          } catch {
            // ignora erro de comprovante individual
          }
        }
      }

      setStatus('success');
      setMessage(
        `${transactions.length} transações exportadas` +
        (receiptsUploaded > 0 ? ` + ${receiptsUploaded} comprovante(s)` : '') +
        ' com sucesso!'
      );
      setDriveUrl(result.webViewLink);

    } catch (err: any) {
      setStatus('error');
      setMessage(err.message || 'Erro ao fazer backup');
    }
  }

  function handleReauth() {
    supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin + '/settings',
        scopes: 'https://www.googleapis.com/auth/drive.file',
      },
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Cloud className="h-5 w-5 text-blue-500" />
          Backup no Google Drive
        </CardTitle>
        <CardDescription>
          Exporte suas transações e comprovantes para uma pasta no Google Drive.
          {user?.name && <span> Olá {user.name}! 👋</span>}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {status === 'idle' && (
          <Button
            onClick={handleBackup}
            className="w-full gap-2 cursor-pointer"
            size="lg"
          >
            <Cloud className="h-5 w-5" />
            Fazer Backup Agora
          </Button>
        )}

        {status === 'no_drive' && (
          <div className="space-y-3">
            <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-lg">
              <AlertCircle className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
              <p className="text-sm text-amber-800">
                Você precisa estar logado com Google e permitir acesso ao Drive.
              </p>
            </div>
            <Button
              onClick={handleReauth}
              className="w-full gap-2 cursor-pointer"
              variant="outline"
            >
              Logar com Google + Drive
            </Button>
          </div>
        )}

        {status === 'loading' && (
          <div className="flex items-center gap-3 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <Loader2 className="h-5 w-5 text-blue-600 animate-spin shrink-0" />
            <p className="text-sm text-blue-800">{message}</p>
          </div>
        )}

        {status === 'success' && (
          <div className="space-y-3">
            <div className="flex items-start gap-3 p-4 bg-green-50 border border-green-200 rounded-lg">
              <CheckCircle2 className="h-5 w-5 text-green-600 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium text-green-800">Backup concluído!</p>
                <p className="text-sm text-green-700 mt-1">{message}</p>
              </div>
            </div>
            {driveUrl && (
              <a
                href={driveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-sm text-blue-600 hover:text-blue-800"
              >
                <ExternalLink className="h-4 w-4" />
                Abrir no Google Drive
              </a>
            )}
            <Button
              onClick={handleBackup}
              variant="outline"
              className="w-full cursor-pointer"
            >
              Fazer outro backup
            </Button>
          </div>
        )}

        {status === 'error' && (
          <div className="space-y-3">
            <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-lg">
              <AlertCircle className="h-5 w-5 text-red-600 mt-0.5 shrink-0" />
              <p className="text-sm text-red-800">{message}</p>
            </div>
            <Button
              onClick={handleBackup}
              variant="outline"
              className="w-full cursor-pointer"
            >
              Tentar novamente
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
