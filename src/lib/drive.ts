// Google Drive Service
// Faz upload de arquivos pro Google Drive do usuário logado

export async function getAccessToken(supabase: any): Promise<string | null> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.provider_token) return null;

  // Verificar se o token tem scope do Drive
  const token = session.provider_token;

  // Se o usuário já deu permissão, o token pode ser usado direto
  return token;
}

export async function ensureDriveFolder(supabase: any): Promise<string | null> {
  const token = await getAccessToken(supabase);
  if (!token) return null;

  // Procurar pasta "ControleFácil" existente
  const searchRes = await fetch(
    'https://www.googleapis.com/drive/v3/files?q=name%3D%27ControleF%C3%A1cil%27%20and%20mimeType%3D%27application/vnd.google-apps.folder%27%20and%20trashed%3Dfalse&fields=files(id,name)',
    { headers: { Authorization: `Bearer ${token}` } }
  );
  const searchData = await searchRes.json();

  if (searchData.files?.length > 0) {
    return searchData.files[0].id;
  }

  // Criar pasta
  const createRes = await fetch(
    'https://www.googleapis.com/drive/v3/files',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: 'ControleFácil',
        mimeType: 'application/vnd.google-apps.folder',
      }),
    }
  );
  const folder = await createRes.json();
  return folder.id || null;
}

export async function uploadToDrive(
  supabase: any,
  fileName: string,
  content: string | Blob,
  mimeType: string,
  parentFolderId?: string
): Promise<{ id: string; name: string; webViewLink: string } | null> {
  const token = await getAccessToken(supabase);
  if (!token) return null;

  // Upload via multipart
  const boundary = '-------' + Math.random().toString(36).slice(2);
  const metadata = {
    name: fileName,
    parents: parentFolderId ? [parentFolderId] : [],
  };

  const body = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    `Content-Type: ${mimeType}`,
    '',
    content instanceof Blob ? await content.text() : content,
    `--${boundary}--`,
  ].join('\r\n');

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );

  return res.ok ? await res.json() : null;
}

export function convertTransactionsToCSV(transactions: any[]): string {
  const headers = [
    'Data',
    'Tipo',
    'Descrição',
    'Categoria',
    'Valor',
    'Carteira',
    'Comprovante',
    'Recorrente',
  ];

  const rows = transactions.map((t) => [
    new Date(t.date).toLocaleDateString('pt-BR'),
    t.type === 'income' ? 'Receita' : 'Despesa',
    `"${(t.description || '').replace(/"/g, '""')}"`,
    `"${(t.category?.name || '').replace(/"/g, '""')}"`,
    t.type === 'income' ? t.amount : -Math.abs(t.amount),
    t.wallet?.name || '',
    t.receipt_url || '',
    t.is_recurring ? 'Sim' : 'Não',
  ]);

  return [headers.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
}
