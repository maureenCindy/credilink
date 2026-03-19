import { Can } from '@/providers/PermissionProvider'
import { Pencil, StickyNote, Send } from 'lucide-react'

interface CommentsTabProps {
  notes?: string
  editingNotes: boolean
  setEditingNotes: (v: boolean) => void
  notesText: string
  setNotesText: (v: string) => void
  onSave: () => void
  isSaving: boolean
}

export function CommentsTab({
  notes,
  editingNotes,
  setEditingNotes,
  notesText,
  setNotesText,
  onSave,
  isSaving,
}: CommentsTabProps) {
  return (
    <div className="space-y-4">
      {/* Notes section */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-medium">Loan Notes</h3>
          {!editingNotes && (
            <Can entity="loans" action="Edit">
              <button
                onClick={() => { setNotesText(notes ?? ''); setEditingNotes(true) }}
                className="inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-[11px] font-medium hover:bg-muted"
              >
                <Pencil className="h-3 w-3" /> {notes ? 'Edit' : 'Add note'}
              </button>
            </Can>
          )}
        </div>

        {editingNotes ? (
          <div className="space-y-3">
            <textarea
              value={notesText}
              onChange={(e) => setNotesText(e.target.value)}
              rows={5}
              className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary/30"
              placeholder="Add notes about this loan..."
              autoFocus
            />
            <div className="flex gap-2">
              <button
                onClick={onSave}
                disabled={isSaving}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                <Send className="h-3 w-3" />
                {isSaving ? 'Saving...' : 'Save'}
              </button>
              <button
                onClick={() => { setEditingNotes(false); setNotesText(notes ?? '') }}
                className="inline-flex h-8 items-center rounded-md border px-3 text-xs font-medium hover:bg-muted"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : notes ? (
          <div className="rounded-lg border p-4">
            <div className="flex items-start gap-2.5">
              <StickyNote className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">{notes}</p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-10 text-center">
            <StickyNote className="mb-2 h-8 w-8 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">No notes yet</p>
            <p className="mt-0.5 text-xs text-muted-foreground/70">Add notes to keep track of important details about this loan.</p>
          </div>
        )}
      </div>
    </div>
  )
}
