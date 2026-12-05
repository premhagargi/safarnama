"use client";

import React, { Component, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  title?: string;
  description?: string;
  compact?: boolean;
}

interface State {
  hasError: boolean;
}

/**
 * Isolated React Error Boundary for client widgets (maps, charts, interactive
 * booking sub-panels) so a widget error never crashes the full page.
 */
export class WidgetErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("WidgetErrorBoundary caught error:", error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className={`rounded-3xl border border-paper-line bg-paper-0 text-center ${
          this.props.compact ? "p-5" : "p-7 sm:p-8"
        }`}
      >
        <p className="t-meta text-crimson">Section temporarily unavailable</p>
        <p className="mt-1.5 text-sm font-medium text-ink">
          {this.props.title ?? "This view could not load cleanly."}
        </p>
        <p className="mt-1 text-xs text-ink-muted">
          {this.props.description ?? "You can continue browsing or retry this module."}
        </p>
        <button
          type="button"
          onClick={() => this.setState({ hasError: false })}
          className="mt-4 inline-flex h-9 items-center justify-center rounded-full border border-paper-line bg-paper-50 px-4 text-xs font-semibold text-ink hover:border-ink/40 cursor-pointer"
        >
          Retry view
        </button>
      </div>
    );
  }
}
