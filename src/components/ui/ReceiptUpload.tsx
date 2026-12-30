import { useState, useRef, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import { Camera, FileText, Trash2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const MAX_SIZE = 1048576; // 1MB
const COMPRESS_THRESHOLD = 512000; // 500KB
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const ACCEPTED_EXT = '.jpg,.jpeg,.png,.webp,.pdf';

interface ReceiptUploadProps {
  userId: string;
  transactionId?: string;
  value?: string | null;
  onChange: (url: string | null) => void;
  disabled?: boolean;
}

function compressImage(file: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const maxDim = 1200;
      let w = img.width;
      let h = img.height;
      if (w > maxDim || h > maxDim) {
        const ratio = Math.min(maxDim / w, maxDim / h);
        w = Math.round(w * ratio);
        h = Math.round(h * ratio);
      }
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, w, h);
      canvas.toBlob(
        (blob) => {
          URL.revokeObjectURL(url);
          if (blob) resolve(blob);
          else reject(new Error('Falha ao comprimir imagem'));
        },
        'image/jpeg',
        0.8,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Falha ao carregar imagem'));
    };
    img.src = url;
  });
}

export function ReceiptUpload({
  userId,
  transactionId,
  value,
  onChange,
  disabled = false,
}: ReceiptUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      // Validate type
      if (!ACCEPTED_TYPES.includes(file.type)) {
        alert('Tipo de arquivo não aceito. Use JPG, PNG, WebP ou PDF.');
        return;
      }

      // Validate size
      if (file.size > MAX_SIZE) {
        alert('Arquivo muito grande. Tamanho máximo: 1MB.');
        return;
      }

      setUploading(true);
      try {
        let uploadFile: File | Blob = file;
        let ext = file.name.split('.').pop() || 'jpg';

        // Compress images over 500KB
        if (file.type.startsWith('image/') && file.size > COMPRESS_THRESHOLD) {
          uploadFile = await compressImage(file);
          ext = 'jpg';
        }

        // Determine path - use transactionId if available, otherwise temp name
        const txId = transactionId || `tmp-${Date.now()}`;
        const filePath = `${userId}/${txId}.${ext}`;

        // Delete old receipt if replacing
        if (value) {
          const oldPath = value.split('/receipts/')[1];
          if (oldPath) {
            await supabase.storage.from('receipts').remove([oldPath]);
          }
        }

        const { error } = await supabase.storage
          .from('receipts')
          .upload(filePath, uploadFile, {
            contentType: file.type === 'application/pdf' ? 'application/pdf' : 'image/jpeg',
            upsert: true,
          });

        if (error) throw error;

        const { data: urlData } = supabase.storage
          .from('receipts')
          .getPublicUrl(filePath);

        onChange(urlData.publicUrl);
      } catch (err) {
        console.error('Upload error:', err);
        alert('Erro ao enviar comprovante. Tente novamente.');
      } finally {
        setUploading(false);
        // Reset file input
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    },
    [userId, transactionId, value, onChange],
  );

  const handleDelete = useCallback(async () => {
    if (!value) return;
    const path = value.split('/receipts/')[1];
    if (path) {
      await supabase.storage.from('receipts').remove([path]);
    }
    onChange(null);
  }, [value, onChange]);

  const isPdf = value?.toLowerCase().endsWith('.pdf');

  return (
    <div className="space-y-2">
      <label className="text-sm font-medium">Comprovante / Nota Fiscal</label>

      {value ? (
        <div className="flex items-center gap-3">
          {/* Thumbnail */}
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 border-dashed border-indigo-300 hover:border-indigo-500 transition-colors"
          >
            {isPdf ? (
              <div className="flex h-full w-full items-center justify-center bg-red-50 dark:bg-red-950">
                <FileText className="h-6 w-6 text-red-500" />
              </div>
            ) : (
              <img
                src={value}
                alt="Comprovante"
                className="h-full w-full object-cover"
              />
            )}
          </button>

          <div className="flex-1 min-w-0">
            <p className="text-sm text-muted-foreground truncate">
              Comprovante anexado
            </p>
            <p className="text-xs text-muted-foreground">
              Clique para visualizar
            </p>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50"
            onClick={handleDelete}
            disabled={disabled || uploading}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ) : (
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED_EXT}
            onChange={handleFileSelect}
            className="hidden"
            disabled={disabled || uploading}
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled || uploading}
            className="w-full gap-2 border-dashed"
          >
            {uploading ? (
              <>
                <svg
                  className="h-4 w-4 animate-spin"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
                Enviando...
              </>
            ) : (
              <>
                <Camera className="h-4 w-4" />
                Anexar comprovante
              </>
            )}
          </Button>
          <p className="mt-1 text-xs text-muted-foreground">
            JPG, PNG, WebP ou PDF · Máx. 1MB
          </p>
        </div>
      )}

      {/* Full preview modal */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="sm:max-w-lg p-0 overflow-hidden">
          <DialogHeader className="p-4 pb-0">
            <DialogTitle>Comprovante</DialogTitle>
          </DialogHeader>
          <div className="p-4 pt-0">
            {isPdf ? (
              <iframe
                src={value ?? undefined}
                className="w-full h-[60vh] rounded-lg border"
                title="Comprovante PDF"
              />
            ) : (
              <img
                src={value ?? undefined}
                alt="Comprovante"
                className="w-full rounded-lg border object-contain max-h-[60vh]"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
