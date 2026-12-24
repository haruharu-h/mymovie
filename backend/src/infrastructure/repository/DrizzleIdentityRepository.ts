import { eq, and } from 'drizzle-orm'
import type { DbProvider } from '../db/DbProvider.js'
import { identities } from '../db/schema.js'
import { Identity } from '../../domain/auth/Identity.js'
import type { IIdentityRepository } from '../../domain/auth/IIdentityRepository.js'

export class DrizzleIdentityRepository implements IIdentityRepository {
  constructor(private readonly dbProvider: DbProvider) {}

  async save(identity: Identity): Promise<void> {
    await this.dbProvider.current().insert(identities).values({
      id: identity.id,
      userId: identity.userId,
      provider: identity.provider,
      providerId: identity.providerId,
      passwordHash: identity.passwordHash,
      createdAt: identity.createdAt,
    })
  }

  async findByProviderAndProviderId(
    provider: 'email' | 'google' | 'github',
    providerId: string,
  ): Promise<Identity | null> {
    const row = await this.dbProvider.current().query.identities.findFirst({
      where: and(
        eq(identities.provider, provider),
        eq(identities.providerId, providerId),
      ),
    })

    if (!row) return null

    return new Identity(
      row.id,
      row.userId,
      row.provider as 'email' | 'google' | 'github',
      row.providerId,
      row.passwordHash,
      row.createdAt,
    )
  }

  async findByUserIdAndProvider(
    userId: string,
    provider: 'email' | 'google' | 'github',
  ): Promise<Identity | null> {
    const row = await this.dbProvider.current().query.identities.findFirst({
      where: and(eq(identities.userId, userId), eq(identities.provider, provider)),
    })

    if (!row) return null

    return new Identity(
      row.id,
      row.userId,
      row.provider as 'email' | 'google' | 'github',
      row.providerId,
      row.passwordHash,
      row.createdAt,
    )
  }

  async updatePasswordHash(identityId: string, newPasswordHash: string): Promise<void> {
    await this.dbProvider.current()
      .update(identities)
      .set({ passwordHash: newPasswordHash })
      .where(eq(identities.id, identityId))
  }
}
