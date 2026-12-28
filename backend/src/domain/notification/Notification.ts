export class Notification {
  constructor(
    readonly id: string,
    readonly recipientId: string,
    readonly reviewId: string,
    readonly readAt: Date | null,
    readonly createdAt: Date,
  ) {}

  canBeReadBy(userId: string): boolean {
    return this.recipientId === userId
  }
}
