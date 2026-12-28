// 「このレビューを通知して」という依頼の預け先。今はプロセス内実行、後でCloud Tasksに差し替える
export interface INotificationQueue {
  enqueueReviewCreated(reviewId: string): Promise<void>
}
