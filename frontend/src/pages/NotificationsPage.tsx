import { useState, useEffect } from 'react'
import { Link } from 'react-router'
import { ApiError } from '@/lib/apiClient'
import { getNotifications, markNotificationAsRead } from '@/lib/services/notificationService'
import type { Notification } from '@/types/notification'

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    const fetchFirstPage = async () => {
      try {
        const data = await getNotifications(null)
        setNotifications(data.notifications)
        setNextCursor(data.nextCursor)
      } catch (error) {
        setErrorMessage(error instanceof ApiError ? error.message : '通知の取得に失敗しました')
      } finally {
        setIsLoading(false)
      }
    }

    fetchFirstPage()
  }, [])

  const handleLoadMore = async () => {
    setIsLoading(true)
    setErrorMessage('')
    try {
      const data = await getNotifications(nextCursor)
      setNotifications(prev => [...prev, ...data.notifications])
      setNextCursor(data.nextCursor)
    } catch (error) {
      setErrorMessage(error instanceof ApiError ? error.message : '通知の取得に失敗しました')
    } finally {
      setIsLoading(false)
    }
  }

  const handleOpen = async (target: Notification) => {
    if (target.readAt) return
    try {
      await markNotificationAsRead(target.id)
      setNotifications(prev => prev.map(n => (n.id === target.id ? { ...n, readAt: new Date().toISOString() } : n)))
    } catch (error) {
      setErrorMessage(error instanceof ApiError ? error.message : '既読にできませんでした')
    }
  }

  return (
    <div className="mx-auto max-w-xl p-6 space-y-4">
      <h1 className="text-xl font-bold">通知</h1>

      {errorMessage && <p className="text-sm text-red-500">{errorMessage}</p>}

      {!isLoading && !errorMessage && notifications.length === 0 && (
        <p className="text-sm text-gray-500">通知はありません</p>
      )}

      <ul className="space-y-2">
        {notifications.map((notification) => (
          <li key={notification.id}>
            <Link
              to={`/movies/${notification.movie.id}`}
              onClick={() => handleOpen(notification)}
              className={`block rounded border p-3 hover:bg-gray-50 ${notification.readAt ? 'text-gray-500' : 'border-black'}`}
            >
              <p className="text-sm">
                {!notification.readAt && <span className="mr-1" aria-label="未読">●</span>}
                <span className="font-medium">{notification.reviewer.name}</span>さんが「
                {notification.movie.title}」を{notification.score.toFixed(1)}点で登録しました
              </p>
              <p className="text-xs text-gray-400">{new Date(notification.createdAt).toLocaleString('ja-JP')}</p>
            </Link>
          </li>
        ))}
      </ul>

      {isLoading && <p className="text-sm text-gray-400">読み込み中...</p>}

      {!isLoading && nextCursor && (
        <button onClick={handleLoadMore} className="text-sm text-gray-500 hover:text-black">
          もっと見る
        </button>
      )}
    </div>
  )
}
