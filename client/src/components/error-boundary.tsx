import { Component } from 'react';
import type { ReactNode } from 'react';
import { Button } from './ui/button';

export class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="grid min-h-dvh place-items-center p-5">
        <div className="panel max-w-md space-y-4 p-6">
          <h1 className="text-xl font-bold">Sweety could not load</h1>
          <p className="text-muted-foreground">Reload the page to try again.</p>
          <Button onClick={() => window.location.reload()}>Reload page</Button>
        </div>
      </main>
    );
  }
}
