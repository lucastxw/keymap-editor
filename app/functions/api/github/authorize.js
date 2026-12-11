const STATE_COOKIE = 'gh_oauth_state'

function parseCookies (cookieHeader) {
  const cookies = {}
  if (!cookieHeader) return cookies
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    const key = part.slice(0, idx).trim()
    const val = part.slice(idx + 1).trim()
    cookies[key] = decodeURIComponent(val)
  }
  return cookies
}

function generateState () {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
}

function stateCookieHeader (value, maxAge) {
  return `${STATE_COOKIE}=${encodeURIComponent(value)}; HttpOnly; Secure; SameSite=Lax; Path=/api/github/authorize; Max-Age=${maxAge}`
}

export async function onRequestGet ({ request, env }) {
  const clientId = env.GITHUB_CLIENT_ID
  const clientSecret = env.GITHUB_CLIENT_SECRET

  if (!clientId || !clientSecret) {
    return new Response('GitHub OAuth is not configured on this deployment.', { status: 501 })
  }

  const url = new URL(request.url)
  const code = url.searchParams.get('code')
  const state = url.searchParams.get('state')
  const redirectUri = `${url.origin}/api/github/authorize`

  if (!code) {
    const newState = generateState()
    const authUrl = new URL('https://github.com/login/oauth/authorize')
    authUrl.searchParams.set('client_id', clientId)
    authUrl.searchParams.set('redirect_uri', redirectUri)
    authUrl.searchParams.set('scope', 'repo')
    authUrl.searchParams.set('state', newState)

    return new Response(null, {
      status: 302,
      headers: {
        Location: authUrl.toString(),
        'Set-Cookie': stateCookieHeader(newState, 600)
      }
    })
  }

  const cookies = parseCookies(request.headers.get('Cookie'))
  if (!state || !cookies[STATE_COOKIE] || cookies[STATE_COOKIE] !== state) {
    return new Response('Invalid OAuth state. Please try logging in again.', {
      status: 400,
      headers: { 'Set-Cookie': stateCookieHeader('', 0) }
    })
  }

  const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: redirectUri
    })
  })

  const tokenData = await tokenResponse.json()
  if (!tokenResponse.ok || !tokenData.access_token) {
    return new Response(
      tokenData.error_description || 'Failed to exchange GitHub OAuth code.',
      {
        status: 400,
        headers: { 'Set-Cookie': stateCookieHeader('', 0) }
      }
    )
  }

  // Pass token in URL hash so it is never sent in Referer headers or logged by servers
  const returnUrl = `${url.origin}/#github_token=${encodeURIComponent(tokenData.access_token)}`
  return new Response(null, {
    status: 302,
    headers: {
      Location: returnUrl,
      'Set-Cookie': stateCookieHeader('', 0)
    }
  })
}
