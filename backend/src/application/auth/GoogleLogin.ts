import { randomUUID } from 'crypto'
import { Identity } from '../../domain/auth/Identity.js'
import { Session } from '../../domain/auth/Session.js'
import { User } from '../../domain/user/User.js'
import { AuditLog } from '../../domain/shared/AuditLog.js'
import type { IIdentityRepository } from '../../domain/auth/IIdentityRepository.js'
import type { ISessionRepository } from '../../domain/auth/ISessionRepository.js'
import type { IUserRepository } from '../../domain/user/IUserRepository.js'
import type { IAuditLogRepository } from '../../domain/shared/IAuditLogRepository.js'
import type { IUnitOfWork } from '../../domain/shared/IUnitOfWork.js'
import type { JwtService } from '../shared/JwtService.js'

type GoogleLoginResult = {
  accessToken: string
  refreshToken: string
}

type GoogleLoginContext = {
  ipAddress: string
  userAgent: string
}

export class GoogleLogin {
  constructor(
    private readonly identityRepository: IIdentityRepository,
    private readonly userRepository: IUserRepository,
    private readonly sessionRepository: ISessionRepository,
    private readonly auditLogRepository: IAuditLogRepository,
    private readonly jwtService: JwtService,
    private readonly unitOfWork: IUnitOfWork,
  ) {}

  async execute(
    googleSub: string,
    email: string,
    name: string,
    ctx: GoogleLoginContext,
  ): Promise<GoogleLoginResult> {
    const identity = await this.identityRepository.findByProviderAndProviderId('google', googleSub)
    let userId: string

    if (identity) {
      // 既存の Google Identity → ログイン
      userId = identity.userId
    } else {
      // Google Identity なし → メールアドレスで既存ユーザーを検索（アカウント統合）
      const existingUser = await this.userRepository.findByEmail(email)

      // 同じメールアドレスのユーザーがいれば、Google Identity を追加して統合する
      userId = existingUser ? existingUser.id : randomUUID()
      const newIdentity = new Identity(
        randomUUID(), userId, 'google', googleSub, null, new Date(),
      )

      // ログイン手段の無い User が残らないようにまとめて保存
      await this.unitOfWork.run(async () => {
        if (!existingUser) {
          await this.userRepository.save(new User(userId, name, email, null, null, null, new Date()))
        }
        await this.identityRepository.save(newIdentity)
      })
    }

    const refreshToken = randomUUID()
    const refreshTokenHash = this.jwtService.hashToken(refreshToken)
    const session = new Session(
      randomUUID(), userId, refreshTokenHash,
      new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), new Date(),
    )
    await this.sessionRepository.save(session)

    const accessToken = await this.jwtService.generateAccessToken(userId)

    await this.auditLogRepository.save(new AuditLog(
      randomUUID(), userId, 'auth.google.login', 'success',
      ctx.ipAddress, ctx.userAgent, null, new Date(),
    ))

    return { accessToken, refreshToken }
  }
}
