import { describe, it, expect, beforeAll } from '@jest/globals'
import type { FastifyRequest, FastifyReply, FastifyInstance } from 'fastify'
import { SignJWT, generateKeyPair } from 'jose'
import { makeAuthenticateCloudTasks } from './authenticateCloudTasks.js'

const AUDIENCE = 'https://backend.example.com'
const ACCOUNT = 'tasks@example.iam.gserviceaccount.com'

describe('authenticateCloudTasks', () => {
  let keys: Awaited<ReturnType<typeof generateKeyPair>>
  let otherKeys: Awaited<ReturnType<typeof generateKeyPair>>

  beforeAll(async () => {
    keys = await generateKeyPair('RS256')
    otherKeys = await generateKeyPair('RS256')
  })

  const sign = (claims: { email?: string; aud?: string; key?: typeof keys.privateKey } = {}) =>
    new SignJWT({ email: claims.email ?? ACCOUNT, email_verified: true })
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuer('https://accounts.google.com')
      .setAudience(claims.aud ?? AUDIENCE)
      .setExpirationTime('5m')
      .sign(claims.key ?? keys.privateKey)

  const run = async (authorization?: string) => {
    const hook = makeAuthenticateCloudTasks({
      audience: AUDIENCE,
      serviceAccountEmail: ACCOUNT,
      getKey: async () => keys.publicKey,
    })
    const request = { headers: { authorization } } as FastifyRequest
    await hook.call({} as FastifyInstance, request, {} as FastifyReply, () => {})
  }

  it('正しいトークンは通る', async () => {
    await expect(run(`Bearer ${await sign()}`)).resolves.toBeUndefined()
  })

  it('トークンが無ければ 401', async () => {
    await expect(run()).rejects.toMatchObject({ statusCode: 401 })
  })

  it('署名が違えば 401', async () => {
    await expect(run(`Bearer ${await sign({ key: otherKeys.privateKey })}`)).rejects.toMatchObject({ statusCode: 401 })
  })

  it('宛先が違えば 401', async () => {
    await expect(run(`Bearer ${await sign({ aud: 'https://other.example.com' })}`)).rejects.toMatchObject({ statusCode: 401 })
  })

  it('別のサービスアカウントは 403', async () => {
    await expect(run(`Bearer ${await sign({ email: 'someone@example.iam.gserviceaccount.com' })}`)).rejects.toMatchObject({ statusCode: 403 })
  })
})
