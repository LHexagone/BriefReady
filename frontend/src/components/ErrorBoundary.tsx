import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected error while loading this view.',
    };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error captured in state for user-friendly fallback UI
  }

  handleRetry = (): void => {
    this.setState({ hasError: false, message: '' });
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className="mx-auto my-4 max-w-md rounded-[12px] border p-4 text-center"
        style={{
          borderColor: 'var(--border-danger)',
          backgroundColor: 'var(--bg-card)',
          color: 'var(--text-primary)',
        }}
      >
        <p className="text-sm font-semibold">
          {this.props.fallbackTitle ?? 'Something went wrong loading this section'}
        </p>
        <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
          {this.state.message}
        </p>
        <button
          type="button"
          onClick={this.handleRetry}
          className="btn-secondary mt-3 inline-flex h-8 items-center px-3 text-xs"
        >
          Try again
        </button>
      </div>
    );
  }
}
