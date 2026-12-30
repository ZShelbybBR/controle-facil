import { useState, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';


interface UploadReceiptResult {
  /** URL pública do arquivo no Supabase Storage (sempre que falhar? retorna null) */
  supabaseUrl: string | null;
  /** URL do arquivo no Google Drive (se upload for bem-sucedido; null se Drive falhar) */
  driveUrl: string | null;
  /** ID do arquivo no Google Drive (para uso interno, ex: remoção futura) */
  driveFileId: string | null;
}

interface UseUploadReceiptReturn {
  upload: (
    file: File,
    userId: string,
    pathPrefix: string, // ex: 'receipts/fixed_expenses' ou 'receipts/scheduled'
  ) => Promise<UploadReceiptResult>;
  uploadingSupabase: boolean;
  uploadingDrive: boolean;
  error: string | null;
}

/**
 * Hook que faz upload duplicado do comprovante:
 * 1. No Supabase Storage (obrigatório, funciona mesmo se o Drive falhar)
 * 2. No Google Drive via Supabase Edge Function 'upload-to-drive' (best-effort)
 *
 * Se o Drive falhar, o app continua usando a URL do Supabase. O erro é reportado
 * mas não bloqueia o fluxo principal.
 */
export function useUploadReceipt(): UseUploadReceiptReturn {
  const [uploadingSupabase, setUploadingSupabase] = useState(false);
  const [uploadingDrive, setUploadingDrive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const errorQueueRef = useRef<string[]>([]);

  const upload = useCallback(
    async (
      file: File,
      userId: string,
      pathPrefix: string,
    ): Promise<UploadReceiptResult> => {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const userIdActual = userId;
      setError(null);
      errorQueueRef.current = [];

      // ── 1. Upload obrigatório: Supabase Storage ──
      setUploadingSupabase(true);
      let supabaseUrl: string | null = null;
      try {
        const ext = (file.name.split('.').pop() || 'bin').toLowerCase();
        const filePath = `${pathPrefix}/${userIdActual}/${Date.now()}.${ext}`;

        const { error: uploadErr } = await supabase.storage.from('receipts').upload(filePath, file);

        if (uploadErr) {
          throw new Error(
            (uploadErr as { message?: string }).message ?? 'Erro ao fazer upload no Supabase Storage',
          );
        }

        const { data: urlData } = supabase.storage.from('receipts').getPublicUrl(filePath);
        supabaseUrl = urlData?.publicUrl ?? null;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Erro desconhecido no upload do Supabase Storage';
        console.error('[useUploadReceipt] Supabase upload error:', err);
        errorQueueRef.current.push(msg);
        setError(msg);
      } finally {
        setUploadingSupabase(false);
      }

      // ── 2. Upload best-effort: Google Drive via Edge Function ──
      let driveUrl: string | null = null;
      let driveFileId: string | null = null;

      if (supabaseUrl != null) {
        // Só tentamos o Drive se o upload no Supabase deu certo (tem o arquivo pronto para enviar).
        setUploadingDrive(true);
        try {
          // Converte o File para base64 (já tendo lido no browser) para enviar ao Edge Function.
          const base64 = await fileToBase64(file);

          const { data: fnData, error: fnErr } = await supabase.functions.invoke<{
            driveUrl?: string;
            driveId?: string;
            success?: boolean;
            error?: string;
          }>('upload-to-drive', {
            body: {
              fileBufferBase64: base64,
              fileName: file.name,
              userId: userIdActual,
              contentType: file.type || 'application/octet-stream',
            },
          });

          if (fnErr) {
            // O Edge Function pode retornar 4xx/5xx com detalhes na resposta; mostra mensagem se possível.
            const fnErrorMessage =
              (fnData as { error?: string }).error ??
              (fnErr instanceof Error ? fnErr.message : 'Erro ao fazer upload no Google Drive');
            console.warn('[useUploadReceipt] Drive upload function error:', fnErr, fnData);
            errorQueueRef.current.push('Google Drive: ' + fnErrorMessage);
            setError((prev) => {
              const existing = prev ? prev + ' | ' : '';
              return existing + 'Google Drive: ' + fnErrorMessage;
            });
          } else {
            const payload: { driveUrl?: string; driveId?: string; success?: boolean; error?: string } = fnData as any;
            if (payload.success === false || payload.driveUrl == null) {
              const fallbackMsg = payload.error ?? 'Função de Drive retornou falha inesperada';
              errorQueueRef.current.push('Google Drive: ' + fallbackMsg);
              setError((prev) => (prev ? prev + ' | ' : '') + 'Google Drive: ' + fallbackMsg);
            } else {
              driveUrl = payload.driveUrl;
              driveFileId = payload.driveId ?? null;
            }
          }
        } catch (driveErr) {
          // Erro de rede ou de conversão de base64, etc. Não quebra o app.
          const msg = driveErr instanceof Error ? driveErr.message : 'Erro de rede no Google Drive';
          console.warn('[useUploadReceipt] Drive upload exception:', driveErr);
          errorQueueRef.current.push('Google Drive: ' + msg);
          setError((prev) => (prev ? prev + ' | ' : '') + 'Google Drive: ' + msg);
        } finally {
          setUploadingDrive(false);
        }
      } else {
        // Supabase falhou; avisa que o Drive também não será tentado.
        const note = 'Google Drive não foi tentado (upload do Supabase falhou)';
        errorQueueRef.current.push(note);
        setError((prev) => (prev ? prev + ' | ' : '') + note);
      }

      return { supabaseUrl, driveUrl, driveFileId };
    },
    [],
  );

  return { upload, uploadingSupabase, uploadingDrive, error };
}

async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const base64 = (reader.result as string).split(',')[1];
      resolve(base64 ?? '');
    };
    reader.onerror = () => reject(new Error('Falha ao converter arquivo para base64'));
  });
}