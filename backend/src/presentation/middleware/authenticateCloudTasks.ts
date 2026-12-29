import type { preHandlerHookHandler } from 'fastify'
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose'
import { AppError } from '../../domain/shared/AppError.js'

const GOOGLE_ISSUER = 'https://accounts.google.com'
const GOOGLE_PUBLIC_KEYS_URL = 'https://www.googleapis.com/oauth2/v3/certs'

type CloudTasksAuthOptions = {
  // トークンの宛先。別のサービス向けに発行されたトークンの使い回しを防ぐ
  audience: string
  // 依頼を出してよいサービスアカウント。Googleの署名だけでは、誰のアカウントでも通ってしまう
  serviceAccountEmail: string
  // テストで差し替える。本番はGoogleの公開鍵を取得する
  getKey?: JWTVerifyGetKey
}

export function makeAuthenticateCloudTasks({
  audience,
  serviceAccountEmail,
  getKey = createRemoteJWKSet(new URL(GOOGLE_PUBLIC_KEYS_URL)),
}: CloudTasksAuthOptions): preHandlerHookHandler {
  return async (request) => {
    const header = request.headers.authorization
    if (!header?.startsWith('Bearer ')) {
      throw new AppError('認証が必要です', 401)
    }

    let email: unknown
    let emailVerified: unknown
    try {
      const { payload } = await jwtVerify(header.slice('Bearer '.length), getKey, {
        issuer: GOOGLE_ISSUER,
        audience,
      })
      email = payload.email
      emailVerified = payload.email_verified
    } catch {
      throw new AppError('認証に失敗しました', 401)
    }

    if (email !== serviceAccountEmail || emailVerified !== true) {
      throw new AppError('権限がありません', 403)
    }
  }
}
