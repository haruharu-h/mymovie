export type Notification = {
  id: string
  readAt: string | null
  createdAt: string
  reviewer: { id: string; name: string }
  movie: { id: string; title: string }
  score: number
}
