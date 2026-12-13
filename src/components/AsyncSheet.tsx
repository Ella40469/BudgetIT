import {
  Component,
  Suspense,
  lazy,
  type ComponentType,
  type LazyExoticComponent,
} from "react"
import Button from "./ui/Button"
import Sheet from "./ui/Sheet"

interface SheetControls {
  open: boolean
  onClose: () => void
}

interface Props<P extends SheetControls> {
  load: () => Promise<{ default: ComponentType<P> }>
  sheetProps: P
}

interface State<P extends SheetControls> {
  requested: boolean
  failed: boolean
  View: LazyExoticComponent<ComponentType<P>>
}

/** Defer downloads until first use, then retain the sheet for its exit animation. */
export default class AsyncSheet<
  P extends SheetControls,
> extends Component<Props<P>, State<P>> {
  constructor(props: Props<P>) {
    super(props)
    this.state = { requested: false, failed: false, View: lazy(props.load) }
  }

  static getDerivedStateFromProps(
    props: Props<SheetControls>,
    state: State<SheetControls>,
  ) {
    return props.sheetProps.open && !state.requested
      ? { requested: true }
      : null
  }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  retry = () => {
    this.setState({ failed: false, View: lazy(this.props.load) })
  }

  render() {
    if (!this.state.requested) return null
    const { open, onClose } = this.props.sheetProps
    const fallback = (
      <Sheet
        open={open}
        onClose={onClose}
        title={this.state.failed ? "This form could not load" : "Loading form…"}
      >
        {this.state.failed ? (
          <div role="alert" className="space-y-3">
            <p className="text-sm text-ink-soft">
              Check your connection and try again.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={this.retry}>Try again</Button>
              <Button
                variant="secondary"
                onClick={() => window.location.reload()}
              >
                Reload app
              </Button>
            </div>
          </div>
        ) : (
          <p role="status" className="text-sm text-ink-soft">
            Loading your form…
          </p>
        )}
        <Button variant="ghost" className="mt-3" onClick={onClose}>
          Cancel
        </Button>
      </Sheet>
    )
    if (this.state.failed) return fallback
    const View = this.state.View
    return (
      <Suspense fallback={fallback}>
        <View {...this.props.sheetProps} />
      </Suspense>
    )
  }
}
