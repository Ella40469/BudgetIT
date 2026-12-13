import laptop from "../../assets/laptop-cut.webp"
import ShortcutList from "../ShortcutList"
import { Art, Swatch } from "../ui/Paint"
import Sheet from "../ui/Sheet"

export default function ShortcutsSheet({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Keyboard shortcuts"
      description="Single keys work anywhere except while typing."
      tint="#eceefb"
      art={
        <>
          <Swatch color="#d6dcf6" shape={1} className="inset-1" />
          <Art src={laptop} className="relative size-full" />
        </>
      }
    >
      <ShortcutList />
    </Sheet>
  )
}
