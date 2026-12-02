import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  fallbackTitle?: string;
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ViewErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected workspace rendering error.' };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Handled cleanly in UI state
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="card" role="alert" style={{ padding: 24, maxWidth: 640, margin: '16px auto' }}>
          <h2 style={{ margin: '0 0 8px' }}>{this.props.fallbackTitle ?? 'Workspace panel could not render'}</h2>
          <p style={{ margin: '0 0 14px', color: 'var(--text-muted)' }}>{this.state.message}</p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => this.setState({ hasError: false, message: '' })}
          >
            Reload Panel
          </button>
        </section>
      );
    }
    return this.props.children;
  }
}
