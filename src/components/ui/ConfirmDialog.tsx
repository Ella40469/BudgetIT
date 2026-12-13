import { TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import Button from './Button'
import Sheet from './Sheet'

interface Props {
  open: boolean
  title: string
  body: ReactNode
  confirmLabel: string
  onConfirm: () => void
  onCancel: () => void
}

/** For destructive actions. Cancel gets initial focus so Enter never destroys data by accident. */
export default function ConfirmDialog({ open, title, body, confirmLabel, onConfirm, onCancel }: Props) {
  return (
    <Sheet
      open={open}
      onClose={onCancel}
      variant="center"
      role="alertdialog"
      title={title}
      tint="#f7e1e4"
      art={
        <span className="flex size-full items-center justify-center">
          <span className="relative flex size-14 items-center justify-center">
            <span aria-hidden className="absolute inset-0 rounded-full bg-clay/15 paint-edge" />
            <TriangleAlert aria-hidden className="relative size-7 text-clay" />
          </span>
        </span>
      }
      description={body}
      footer={
        <div className="grid grid-cols-2 gap-2 pt-1">
          <Button variant="secondary" onClick={onCancel} data-autofocus>
            Cancel
          </Button>
          <Button variant="danger" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      }
    />
  )
}
