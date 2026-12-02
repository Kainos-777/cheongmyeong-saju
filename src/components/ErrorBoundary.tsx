import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Moon, RotateCcw } from 'lucide-react';

export interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  public state: ErrorBoundaryState = {
    hasError: false,
  };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    if (typeof console !== 'undefined' && typeof console.error === 'function') {
      const firstFrame = info.componentStack
        ?.split('\n')
        .map((line) => line.trim())
        .find(Boolean);
      console.error(
        '[Cheongmyeong] Render boundary caught:',
        error.name,
        error.message,
        firstFrame ?? '',
      );
    }
  }

  private handleReload = (): void => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  public render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        className="flex min-h-dvh w-full items-center justify-center px-4 py-10"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          color: 'var(--text-primary)',
        }}
      >
        <section
          role="alert"
          aria-live="assertive"
          className="apple-card w-full max-w-md p-6 text-center sm:p-8"
        >
          <div
            className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border"
            style={{
              backgroundColor: 'var(--accent-gold-soft)',
              borderColor:
                'color-mix(in srgb, var(--accent-gold) 38%, transparent)',
              color: 'var(--accent-gold)',
            }}
            aria-hidden="true"
          >
            <Moon className="h-5 w-5" />
          </div>

          <h1 className="font-serif-kr text-xl font-bold tracking-tight sm:text-2xl">
            잠시 별자리가 흐려졌습니다
          </h1>

          <p
            className="mt-2.5 text-sm leading-relaxed"
            style={{ color: 'var(--text-secondary)' }}
          >
            화면을 정돈하는 중 예기치 않은 흔들림이 있었습니다. 아래 버튼을
            누르면 처음처럼 맑게 다시 불러옵니다.
          </p>

          <button
            type="button"
            onClick={this.handleReload}
            className="mt-6 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-opacity hover:opacity-95 active:scale-[0.99]"
            style={{
              backgroundColor: 'var(--accent-gold)',
              color: 'var(--accent-gold-ink, #06070b)',
            }}
          >
            <RotateCcw className="h-4 w-4" />
            화면 다시 불러오기
          </button>
        </section>
      </div>
    );
  }
}

export default ErrorBoundary;
