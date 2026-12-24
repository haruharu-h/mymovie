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

type GitHubLoginResult = {
  accessToken: string
  refreshToken: string
}

type GitHubLoginContext = {
  ipAddress: string
  userAgent: string
}

export class GitHubLogin {
  constructor(
    private readonly identityRepository: IIdentityRepository,
    private readonly userRepository: IUserRepository,
    private readonly sessionRepository: ISessionRepository,
    private readonly auditLogRepository: IAuditLogRepository,
    private readonly jwtService: JwtService,
    private readonly unitOfWork: IUnitOfWork,
  ) {}

  async execute(
    githubId: string,
    name: string,
    email: string | null,
    ctx: GitHubLoginContext,
  ): Promise<GitHubLoginResult> {
    const identity = await this.identityRepository.findByProviderAndProviderId('github', githubId)
    let userId: string

    if (identity) {
      // 既存の GitHub Identity → ログイン
      userId = identity.userId
    } else {
      // GitHub Identity なし → メールアドレスで既存ユーザーを検索（アカウント統合）
      const existingUser = email ? await this.userRepository.findByEmail(email) : null

      // 同じメールアドレスのユーザーがいれば、GitHub Identity を追加して統合する
      userId = existingUser ? existingUser.id : randomUUID()
      const newIdentity = new Identity(
        randomUUID(), userId, 'github', githubId, null, new Date(),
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
      randomUUID(), userId, 'auth.github.login', 'success',
      ctx.ipAddress, ctx.userAgent, null, new Date(),
    ))

    return { accessToken, refreshToken }
  }
}
