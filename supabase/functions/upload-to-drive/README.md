# Edge Function: upload-to-drive

**Objetivo**: duplicar comprovante do ControleFácil — salva no Supabase Storage + no Google Drive (pasta `Controle Fácil/{userId}/`).

- Recebe via POST: `{ fileBufferBase64, fileName, userId, contentType }`
- Salva o arquivo em `Controle Fácil` → subpasta do `userId`
- Retorna `{ success, driveUrl, driveId }`

## Configuração (Google Cloud + Supabase Secrets)

### 1. Criar Service Account
1. https://console.cloud.google.com/iam-admin/serviceaccounts
2. **Criar conta de serviço** (nome: `controlefacil-uploader`, descrição: opcional)
3. Pressione **DESSA CONTA DE SERVIÇO** → **Chaves** → **Adicionar chave** → **Criar nova chave (JSON)** → **Baixar**.
4. O JSON baixado contém: `client_email`, `private_key`, `private_key_id`. Guarde com cuidado.

### 2. Ativar a API Google Drive
1. https://console.cloud.google.com/apis/library/drive.googleapis.com
2. **Ativar**.
3. Opção comum: conceder ao service account permissão de "Editor" na pasta `Controle Fácil` OU criar a pasta e compartilhar
   - Crie a pasta com o **email do service account** como colaborador com permissão de **Editar**.

### 3. Supabase Secrets
Use `supabase secrets set` **ou** faça pelo console em https://supabase.com/dashboard → Project → Settings → API → Service Role Key / Secrets (ou ícone de `⚙` → "Edge Functions secrets"):

```bash
supabase secrets set \
  GOOGLE_SERVICE_ACCOUNT_EMAIL="seu-service-account@seuprojeto-xxx.iam.gserviceaccount.com" \
  GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n" \
  GOOGLE_PRIVATE_KEY_ID="XXXXYYYYYYY"
```

**Atenção**: O `private_key` em JSON tem newline — substitua por `\n` literal na variável de ambiente:
- Abra o JSON, copie `private_key` (inclui `-----BEGIN...` e `-----END...`)
- Substitua cada quebra de linha pelo caractere literal `\n` e coloque entre aspas.

### 4. Deploy
No diretório do projeto, deployar a função:

```bash
supabase functions deploy upload-to-drive --project-ref uynjujockabzfohlwigv
```

### 5. URL da função
Após deploy, a URL é:
```
https://uynjujockabzfohlwigv.functions.supabase.co/functions/v1/upload-to-drive
```
Use essa URL no frontend em chamadas de HTTP ao invés de `supabase.functions.invoke` se quiser acesso cross-domain; ou prefira `supabase.functions.invoke` com o nome `'upload-to-drive'`.

## Testes manuais (opcional)

```bash
node -e '
const fs = require("fs");
const b64 = fs.readFileSync("seuarquivo.jpg").toString("base64");
fetch("https://uynjujockabzfohlwigv.functions.supabase.co/functions/v1/upload-to-drive", {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: "Bearer <token>" },
  body: JSON.stringify({ fileBufferBase64: b64, fileName: "teste.jpg", userId: "user-123", contentType: "image/jpeg" })
}).then(r => r.json()).then(console.log)
'
```

**Nota**: Para testes, usar o token JWT de usuário autenticado (ou usar o `Authorization: Bearer` do service account não aplica). A função não requer autenticação no escopo do servidor — mas no app real, o cliente deve estar logado e ter permissão de upload de comprovante.
