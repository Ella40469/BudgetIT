import {
  Component,
  Suspense,
  lazy,
  type ComponentType,
  type LazyExoticComponent,
} from "react"
import Button from "./ui/Button"

interface Props {
  load: () => Promise<{ default: ComponentType }>
}

interface State {
  failed: boolean
  View: LazyExoticComponent<ComponentType>
}

/** Keeps navigation usable while a screen loads, including after a failed download. */
export default class AsyncView extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { failed: false, View: lazy(props.load) }
  }

  static getDerivedStateFromError(): Partial<State> {
    return { failed: true }
  }

  retry = () => {
    // React.lazy caches rejected promises. A fresh instance lets a new request try again.
    this.setState({ failed: false, View: lazy(this.props.load) })
  }

  render() {
    if (this.state.failed) {
      return (
        <div
          role="alert"
          className="space-y-3 px-5 py-16 text-center text-ink-soft"
        >
          <p>
            This screen could not load. Check your connection and try again.
          </p>
          <div className="flex justify-center gap-2">
            <Button variant="secondary" onClick={this.retry}>
              Try again
            </Button>
            <Button variant="ghost" onClick={() => window.location.reload()}>
              Reload app
            </Button>
          </div>
        </div>
      )
    }
    const View = this.state.View
    return (
      <Suspense
        fallback={
          <p role="status" className="px-5 py-16 text-center text-ink-soft">
            Loading screen…
          </p>
        }
      >
        <View />
      </Suspense>
    )
  }
}
