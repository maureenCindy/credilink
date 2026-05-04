import { useMemo, useState } from 'react'
import { useLoanComments, useAddLoanComment, useUpdateLoanComment, useDeleteLoanComment } from '@/hooks/useLoans'
import { useAuthStore } from '@/stores/auth.store'
import { usePermissions } from '@/providers/PermissionProvider'
import { ChevronDown, MessageSquare, Send, Pencil, Trash2, Check, X } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'

// Server caps comment content; mirror it on the client so the textarea hard-stops typing
// instead of toasting a generic error after the user sends a 5000-char message.
const MAX_COMMENT_LENGTH = 4000

// Lazy-render budget: backend returns the full thread (no pagination yet), so render only the
// most recent N entries up front. The user expands "Show older" when they want the rest.
// Long-running loans can rack up dozens of entries — flat scroll past all of them is harsh.
const INITIAL_VISIBLE = 20

interface CorrespondenceTabProps {
  loanId: string
}

/**
 * Loan correspondence thread (UI label: "Correspondence"; under the hood it's a comment list).
 * Replaces the old single-blob notes editor. Designed to support negotiation flows where
 * multiple authored entries accumulate over time — each entry is timestamped, attributed,
 * and edit/delete is restricted to the author (with Owner override on delete for moderation).
 */
export function CommentsTab({ loanId }: CorrespondenceTabProps) {
  const user = useAuthStore((s) => s.user)
  // isOwner from PermissionProvider matches both the OWNER role *and* tenant.ownerUserId ===
  // userId — the previous direct role check missed the second case (e.g. an OWNER demoted on
  // role but still owning the tenant). Backend mirrors this with author-or-tenant-owner gating
  // in LoanCommentService.deleteComment.
  const { isOwner } = usePermissions()
  const { data: commentsData, isLoading, isError, refetch } = useLoanComments(loanId)
  const addComment = useAddLoanComment()
  const updateComment = useUpdateLoanComment()
  const deleteComment = useDeleteLoanComment()

  const [composer, setComposer] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editText, setEditText] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)

  const comments = commentsData?.data ?? []

  // Lazy-render: cap the rendered slice to the most recent INITIAL_VISIBLE until the user
  // expands. Comments are oldest-first, so slice from the tail. The hidden-count powers the
  // "Show older" affordance.
  const { visibleComments, hiddenCount } = useMemo(() => {
    if (showAll || comments.length <= INITIAL_VISIBLE) {
      return { visibleComments: comments, hiddenCount: 0 }
    }
    return {
      visibleComments: comments.slice(comments.length - INITIAL_VISIBLE),
      hiddenCount: comments.length - INITIAL_VISIBLE,
    }
  }, [comments, showAll])

  const handleAdd = (e?: React.FormEvent) => {
    e?.preventDefault()
    const trimmed = composer.trim()
    if (!trimmed || addComment.isPending) return
    addComment.mutate({ loanId, content: trimmed }, { onSuccess: () => setComposer('') })
  }

  // Cmd/Ctrl + Enter posts — the standard chat shortcut. Shift+Enter still inserts a newline
  // so multi-line entries (the common case for negotiation notes) don't accidentally submit.
  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      handleAdd()
    }
  }
  const handleEditKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      handleSaveEdit()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      handleCancelEdit()
    }
  }

  const handleStartEdit = (commentId: string, content: string) => {
    setEditingId(commentId)
    setEditText(content)
  }

  const handleSaveEdit = () => {
    if (!editingId) return
    const trimmed = editText.trim()
    if (!trimmed) return
    updateComment.mutate(
      { loanId, commentId: editingId, content: trimmed },
      { onSuccess: () => { setEditingId(null); setEditText('') } },
    )
  }

  const handleCancelEdit = () => {
    setEditingId(null)
    setEditText('')
  }

  const handleDelete = (commentId: string) => {
    deleteComment.mutate(
      { loanId, commentId },
      { onSuccess: () => setConfirmDeleteId(null) },
    )
  }

  function relativeTime(dateStr: string): string {
    try { return formatDistanceToNow(new Date(dateStr), { addSuffix: true }) } catch { return dateStr }
  }

  function initials(name: string | null): string {
    if (!name) return '?'
    return name.split(/\s+/).filter(Boolean).map((w) => w[0]).join('').toUpperCase().slice(0, 2)
  }

  return (
    <div className="space-y-4">
      {/* Thread — chronological, oldest first. New entries land at the bottom; the composer
          sits below the thread so the natural reading order is preserved. */}
      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-start gap-3">
              <div className="h-8 w-8 shrink-0 rounded-full bg-muted animate-pulse" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3.5 w-32 rounded bg-muted animate-pulse" />
                <div className="h-3 w-full rounded bg-muted animate-pulse" />
                <div className="h-3 w-2/3 rounded bg-muted animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-center text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          <p>Couldn't load correspondence.</p>
          <button type="button" onClick={() => refetch()} className="mt-2 inline-flex h-8 items-center rounded-md border px-3 text-xs font-medium hover:bg-red-100 dark:hover:bg-red-900">
            Try again
          </button>
        </div>
      ) : comments.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12 text-center">
          <MessageSquare className="mb-2 h-8 w-8 text-muted-foreground/40" aria-hidden="true" />
          <p className="text-sm font-medium">No correspondence yet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Use this space to capture decisions, negotiations, or context other team members will need.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {/* "Show older" reveal — lazy-render keeps long threads from front-loading the page
              with N stale entries. Click expands to the full set; there's no "collapse" path
              since users coming back from a long history rarely want to re-hide it. */}
          {hiddenCount > 0 && (
            <li>
              <button
                type="button"
                onClick={() => setShowAll(true)}
                className="flex w-full items-center justify-center gap-1.5 rounded-md border border-dashed py-2 text-[11.5px] font-medium text-muted-foreground hover:bg-muted/40 hover:text-foreground"
              >
                <ChevronDown className="h-3 w-3" aria-hidden="true" />
                Show {hiddenCount} older entr{hiddenCount === 1 ? 'y' : 'ies'}
              </button>
            </li>
          )}
          {visibleComments.map((c) => {
            const isAuthor = c.authorId === user?.id
            const canEdit = isAuthor
            const canDelete = isAuthor || isOwner
            const isEditingThis = editingId === c.id
            const isConfirmDelete = confirmDeleteId === c.id

            return (
              <li key={c.id} className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-semibold text-primary" aria-hidden="true">
                  {initials(c.authorName)}
                </div>
                <div className="min-w-0 flex-1 rounded-lg border bg-card p-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="flex min-w-0 items-baseline gap-2">
                      <span className="text-sm font-medium truncate">{c.authorName ?? 'Unknown user'}</span>
                      <span className="text-[11px] text-muted-foreground">
                        {relativeTime(c.createdAt)}{c.edited ? ' · edited' : ''}
                      </span>
                    </div>
                    {!isEditingThis && (canEdit || canDelete) && (
                      <div className="flex shrink-0 items-center gap-1">
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => handleStartEdit(c.id, c.content)}
                            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                            aria-label="Edit comment"
                            title="Edit"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(c.id)}
                            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-red-600"
                            aria-label="Delete comment"
                            title="Delete"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {isEditingThis ? (
                    <div className="mt-2 space-y-2">
                      <textarea
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        onKeyDown={handleEditKeyDown}
                        rows={3}
                        maxLength={MAX_COMMENT_LENGTH}
                        className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                        autoFocus
                      />
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[11px] text-muted-foreground">
                          {editText.length}/{MAX_COMMENT_LENGTH} · ⌘/Ctrl+Enter to save · Esc to cancel
                        </p>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={handleSaveEdit}
                            disabled={!editText.trim() || updateComment.isPending}
                            className="inline-flex h-7 items-center gap-1 rounded-md bg-primary px-2.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                          >
                            <Check className="h-3 w-3" /> Save
                          </button>
                          <button
                            type="button"
                            onClick={handleCancelEdit}
                            className="inline-flex h-7 items-center gap-1 rounded-md border px-2.5 text-xs font-medium hover:bg-muted"
                          >
                            <X className="h-3 w-3" /> Cancel
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : isConfirmDelete ? (
                    <div className="mt-2 flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200">
                      <span>Delete this entry?</span>
                      <button
                        type="button"
                        onClick={() => handleDelete(c.id)}
                        disabled={deleteComment.isPending}
                        className="ml-auto rounded px-2 py-0.5 font-medium text-red-700 hover:bg-red-100 disabled:opacity-50 dark:text-red-300 dark:hover:bg-red-900/30"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded px-2 py-0.5 text-muted-foreground hover:bg-red-100 dark:hover:bg-red-900/30"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed">{c.content}</p>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {/* Composer — gating handled at the page level (Comments tab is hidden in the bar
          when the user lacks `loans:full` field tier; route fallback covers URL deep-links).
          So no additional gate wrapper here — by the time this renders, the user is allowed.
          Cmd/Ctrl+Enter posts; Shift+Enter inserts a newline so multi-line entries work. */}
      <form onSubmit={handleAdd} className="space-y-2 rounded-lg border bg-card p-3">
        <label htmlFor="loan-comment-composer" className="block text-xs font-medium text-muted-foreground">
          Add to the correspondence
        </label>
        <textarea
          id="loan-comment-composer"
          value={composer}
          onChange={(e) => setComposer(e.target.value)}
          onKeyDown={handleComposerKeyDown}
          rows={3}
          maxLength={MAX_COMMENT_LENGTH}
          placeholder="Write a note, capture a decision, or respond to a previous entry..."
          className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        />
        <div className="flex items-center justify-between">
          <p className="text-[11px] text-muted-foreground">
            {composer.length}/{MAX_COMMENT_LENGTH} · ⌘/Ctrl+Enter to post
          </p>
          <button
            type="submit"
            disabled={!composer.trim() || addComment.isPending}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            <Send className="h-3 w-3" />
            {addComment.isPending ? 'Posting…' : 'Post'}
          </button>
        </div>
      </form>
    </div>
  )
}
