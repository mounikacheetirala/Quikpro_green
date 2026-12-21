import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class AppErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("QuikPro UI error", error, errorInfo);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <main className="qp-system-page" id="main-content">
        <section className="qp-system-card" role="alert">
          <p className="qp-system-eyebrow">Something went wrong</p>
          <h1>We could not display this page</h1>
          <p>
            Your information has not been submitted again. Refresh the page or
            return to QuikPro home.
          </p>
          <div className="qp-system-actions">
            <button type="button" onClick={() => window.location.reload()}>
              Refresh page
            </button>
            <a href="/">Return home</a>
          </div>
        </section>
      </main>
    );
  }
}

