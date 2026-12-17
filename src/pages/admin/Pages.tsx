import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import DOMPurify from 'dompurify'
import { toast } from 'sonner'
import { supabase, friendlyError } from '@/lib/supabase'
import { simpleTextToHtml } from '@/lib/simpleText'
import { formatDate } from '@/lib/format'
import { useAuth } from '@/lib/auth'
import { Button } from '@/components/ui/button'
import { TextAreaField, TextField } from '@/components/ui/field'
import { Badge, Skeleton } from '@/components/ui/misc'
import { AdminHeader, Panel } from './AdminApp'

interface Page { slug: string; title: string; body_html: string; is_published: boolean; needs_owner_review: boolean; updated_at: string }

export default function Pages() {
  const qc = useQueryClient()
  const { user } = useAuth()
  const [slug, setSlug] = useState<string | null>(null)
  const list = useQuery({ queryKey: ['admin-pages'], queryFn: async () => { const { data, error } = await supabase.from('cms_pages').select('*').order('slug'); if (error) throw error; return data as Page[] } })
  const page = list.data?.find((p) => p.slug === slug)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (page) { setTitle(page.title); setBody(page.body_html) } }, [page])

  async function save(publish: boolean) {
    if (!page) return
    if (publish && /\[[A-Z][^\]]*\](?!\()/.test(body)) { toast.error('Please replace every [PLACEHOLDER IN BRACKETS] with your real details before publishing.'); return }
    setBusy(true)
    const { error } = await supabase.from('cms_pages').update({ title, body_html: body, is_published: publish, needs_owner_review: !publish, updated_by: user?.id, updated_at: new Date().toISOString() }).eq('slug', page.slug)
    setBusy(false)
    if (error) { toast.error(friendlyError(error)); return }
    toast.success(publish ? 'Published' : 'Saved as draft'); qc.invalidateQueries({ queryKey: ['admin-pages'] }); qc.invalidateQueries({ queryKey: ['cms'] })
  }

  return (
    <>
      <AdminHeader title="Policies & pages" description="We’ve prepared starting templates. They are not legal advice: read each one, replace every [BRACKETED] detail with your real information, and publish only when you’re happy." />
      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <Panel title="Pages">
          {list.isLoading ? <Skeleton className="h-40" /> : (
            <ul className="flex flex-col gap-1">{list.data?.map((p) => (
              <li key={p.slug}><button type="button" onClick={() => setSlug(p.slug)} aria-current={slug === p.slug} className={`flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-sm ${slug === p.slug ? 'bg-wine-700 text-ivory' : 'hover:bg-sand'}`}>
                {p.title}{p.is_published ? <Badge tone="success">Live</Badge> : <Badge tone="warning">Draft</Badge>}</button></li>))}</ul>
          )}
        </Panel>
        {page ? (
          <Panel title={`Editing: ${page.title}`}>
            <div className="grid gap-6 xl:grid-cols-2">
              <div className="flex flex-col gap-4">
                <TextField label="Page title" value={title} onChange={(e) => setTitle(e.target.value)} />
                <TextAreaField label="Text" value={body} onChange={(e) => setBody(e.target.value)} className="min-h-[420px] font-mono text-sm"
                  hint={<>Write normally. <code>## </code> makes a heading, <code>- </code> a bullet, <code>**word**</code> bold, <code>[text](/contact)</code> a link.</>} />
                <p className="text-xs text-ink-muted">Last updated {formatDate(page.updated_at)}</p>
                <div className="flex flex-wrap gap-2"><Button onClick={() => save(true)} loading={busy}>Publish</Button><Button variant="secondary" onClick={() => save(false)} disabled={busy}>Save draft{page.is_published ? ' (unpublish)' : ''}</Button></div>
              </div>
              <div><p className="mb-2 text-sm font-medium">Preview</p>
                <div className="prose-boutique max-h-[600px] overflow-y-auto border border-line bg-white p-5 text-sm" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(simpleTextToHtml(body)) }} /></div>
            </div>
          </Panel>
        ) : <Panel><p className="text-sm text-ink-muted">Choose a page on the left to read and edit it.</p></Panel>}
      </div>
    </>
  )
}
