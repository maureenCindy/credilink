import { useState } from 'react'
import { useTaskComments, useAddComment, useDeleteComment } from '@/hooks/useTasks'
import { useAuthStore } from '@/stores/auth.store'
import { Send, Trash2 } from 'lucide-react'

interface TaskCommentThreadProps {
  taskId: string
}

export function TaskCommentThread({ taskId }: TaskCommentThreadProps) {
  const user = useAuthStore((s) => s.user)
  const { data: commentsData, isLoading } = useTaskComments(taskId)
  const addComment = useAddComment()
  const deleteComment = useDeleteComment()
  const [content, setContent] = useState('')

  const comments = commentsData?.data ?? []

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!content.trim()) return
    addComment.mutate(
      { taskId, content: content.trim() },
      { onSuccess: () => setContent('') },
    )
  }

  function fmtTime(dateStr: string) {
    const d = new Date(dateStr)
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) +
      ' ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  }

  function getInitials(name?: string) {
    if (!name) return '?'
    return name.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2)
  }

  if (isLoading) {
    return <div className="py-2 text-xs text-muted-foreground">Loading comments...</div>
  }

  return (
    <div className="space-y-3">
      {comments.length === 0 && (
        <p className="text-xs text-muted-foreground">No comments yet</p>
      )}

      {comments.map((comment) => (
        <div key={comment.id} className="flex gap-2">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[9px] font-semibold text-primary">
            {getInitials(comment.authorName)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium">{comment.authorName ?? 'Unknown'}</span>
              <span className="text-[10px] text-muted-foreground">{fmtTime(comment.createdAt)}</span>
              {comment.authorId === user?.id && (
                <button
                  onClick={() => deleteComment.mutate({ taskId, commentId: comment.id })}
                  className="ml-auto rounded p-0.5 text-muted-foreground hover:text-red-600"
                  title="Delete"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </div>
            <p className="mt-0.5 text-xs text-foreground">{comment.content}</p>
          </div>
        </div>
      ))}

      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="text"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Add a comment..."
          className="h-8 flex-1 rounded-md border bg-background px-3 text-xs outline-none focus:border-primary"
        />
        <button
          type="submit"
          disabled={!content.trim() || addComment.isPending}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </div>
  )
}
