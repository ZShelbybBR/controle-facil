import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'

const DRIVE_API = 'https://www.googleapis.com/drive/v3'
const DRIVE_UPLOAD_SCOPE = 'https://www.googleapis.com/auth/drive.file'

async function getAccessToken() {
  const clientEmail = Deno.env.get('GOOGLE_SERVICE_ACCOUNT_EMAIL')
  const privateKey = Deno.env.get('GOOGLE_PRIVATE_KEY')
  const privateKeyId = Deno.env.get('GOOGLE_PRIVATE_KEY_ID')

  if (!clientEmail || !privateKey || !privateKeyId) {
    throw new Error('Credenciais do Service Account não configuradas no Supabase Secrets')
  }

  const now = Math.floor(Date.now() / 1000)
  const iat = now
  const exp = iat + 3600

  const header = { alg: 'RS256', typ: 'JWT', kid: privateKeyId }
  const payload = {
    iss: clientEmail,
    sub: clientEmail,
    aud: 'https://oauth2.googleapis.com/token',
    iat,
    exp,
    scope: DRIVE_UPLOAD_SCOPE,
  }

  const encoder = new TextEncoder()
  const signingInput = encoder.encode(JSON.stringify(header) + '.' + JSON.stringify(payload))

  const privateKeyBuffer = Deno.readFileSync(privateKey) || new Uint8Array()
  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    privateKey.trim().startsWith('-----BEGIN') ? privateKey : Buffer.from(privateKey, 'base64').toString('utf8'),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign' as never],
  )

  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', cryptoKey, signingInput)
  const signatureBase64 = btoa(String.fromCharCode(...new Uint8Array(signature)))

  const jwt = btoa(JSON.stringify(header)) + '.' + btoa(JSON.stringify(payload)) + '.' + signatureBase64

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  })

  const tokenData = await tokenRes.json()
  if (!tokenData.access_token) {
    throw new Error('Falha ao obter access_token: ' + JSON.stringify(tokenData))
  }
  return tokenData.access_token as string
}

async function getOrCreateFolderId(accessToken: string, parentId?: string, name?: string): Promise<string> {
  const searchQ = `name='${name ?? 'Controle Fácil'}' and mimeType='application/vnd.google-apps.folder' and trashed=false${parentId ? ` and parents in '${parentId}'` : ''}`
  const searchRes = await fetch(`${DRIVE_API}/files?q=${encodeURIComponent(searchQ)}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  const searchData = await searchRes.json() as { files?: { id: string; name: string }[] }
  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0].id
  }

  const createRes = await fetch(`${DRIVE_API}/files`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: name ?? 'Controle Fácil',
      mimeType: 'application/vnd.google-apps.folder',
      parents: parentId ? [parentId] : [],
    }),
  })
  const createData = await createRes.json() as { id?: string; error?: { message: string } }
  if (!createData.id) throw new Error('Falha ao criar pasta: ' + (createData.error?.message ?? JSON.stringify(createData)))
  return createData.id
}

async function getOrCreateUserFolder(accessToken: string, mainFolderId: string, userId: string): Promise<string> {
  const searchQ = `name='${userId}' and mimeType='application/vnd.google-apps.folder' and trashed=false and parents in '${mainFolderId}'`
  const searchRes = await fetch(`${DRIVE_API}/files?q=${encodeURIComponent(searchQ)}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  const searchData = await searchRes.json() as { files?: { id: string }[] }
  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0].id
  }

  const createRes = await fetch(`${DRIVE_API}/files`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: userId,
      mimeType: 'application/vnd.google-apps.folder',
      parents: [mainFolderId],
    }),
  })
  const createData = await createRes.json() as { id?: string; error?: { message: string } }
  if (!createData.id) throw new Error('Falha ao criar pasta do usuário: ' + (createData.error?.message ?? JSON.stringify(createData)))
  return createData.id
}

async function uploadFile(accessToken: string, folderId: string, fileName: string, buffer: ArrayBuffer, contentType: string) {
  // Inicializar upload resumável
  const initRes = await fetch(`${DRIVE_API}/files?uploadType=resumable`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json; charset=UTF-8' },
    body: JSON.stringify({ name: fileName, parents: [folderId], mimeType: contentType }),
  })
  const initData = await initRes.json() as { uploadUrl?: string; error?: { message: string } }
  if (!initData.uploadUrl) throw new Error('Falha ao inicializar upload: ' + (initData.error?.message ?? JSON.stringify(initData)))

  const uploadRes = await fetch(initData.uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': contentType },
    body: buffer,
  })

  if (!uploadRes.ok) {
    const text = await uploadRes.text()
    throw new Error('Falha no upload do arquivo: ' + text)
  }

  const uploadedFile = await uploadRes.json() as { id?: string; webViewLink?: string; error?: { message: string } }
  if (!uploadedFile.id) throw new Error('Arquivo não retornado: ' + (uploadedFile.error?.message ?? JSON.stringify(uploadedFile)))
  return { id: uploadedFile.id, webViewLink: uploadedFile.webViewLink }
}

serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 })
  }

  try {
    let body: { fileBufferBase64: string; fileName: string; userId: string; contentType: string }
    try {
      body = await req.json()
    } catch {
      return Response.json({ success: false, error: 'Body inválido: esperado JSON' }, { status: 400 })
    }

    const { fileBufferBase64, fileName, userId, contentType } = body
    if (!fileBufferBase64 || !fileName || !userId) {
      return Response.json({ success: false, error: 'Campos obrigatórios: fileBufferBase64, fileName, userId' }, { status: 400 })
    }

    const buffer = Uint8Array.from(atob(fileBufferBase64), c => c.charCodeAt(0)).buffer

    const accessToken = await getAccessToken()
    const mainFolderId = await getOrCreateFolderId(accessToken, undefined, 'Controle Fácil')
    const userFolderId = await getOrCreateUserFolder(accessToken, mainFolderId, userId)
    const driveFile = await uploadFile(accessToken, userFolderId, fileName, buffer, contentType)

    return Response.json({
      success: true,
      driveUrl: `https://drive.google.com/file/d/${driveFile.id}/view`,
      driveId: driveFile.id,
    })
  } catch (err) {
    console.error('[upload-to-drive]', err)
    return Response.json({ success: false, error: (err as Error).message }, { status: 500 })
  }
})