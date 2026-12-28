/*
 * Legal.tsx · Privacy Policy, Terms and Conditions, and Local Storage Policy as a pop-up
 * (text in docs.ts). Opened from Help & privacy → Policies and from the Sign in screen;
 * there are no separate policy pages. Uses no router links, so it also works before sign-in.
 */
import { Modal } from '../ui/Modal.tsx'
import { DOCS, LAST_UPDATED, type DocId } from './docs.ts'
import { tr } from '../i18n/i18n.ts'

/** One policy in a pop-up: date, intro, short sections. */
export function PolicyDialog({ id, onClose }: { id: DocId; onClose: () => void }) {
  const doc = DOCS[id]
  return (
    <Modal title={doc.title} onClose={onClose}>
      <div className="px-1 sm:px-0">
        <p className="text-sm leading-relaxed font-extrabold tracking-[0.12em] text-muted uppercase">{tr('Last updated {0}', LAST_UPDATED)}</p>
        <p className="mt-3 text-lg leading-relaxed font-semibold">{doc.intro}</p>
        <dl className="mt-5 space-y-5">
          {doc.sections.map(([heading, body]) => (
            <div key={heading}>
              <dt className="font-black leading-snug">{heading}</dt>
              <dd className="mt-1 leading-relaxed font-semibold text-muted">{body}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Modal>
  )
}
