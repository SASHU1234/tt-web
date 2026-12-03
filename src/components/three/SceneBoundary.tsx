"use client";

import { Component, type ReactNode } from "react";

/**
 * Catches a 3D scene that fails to load or start (chunk error, no WebGL context) and renders
 * nothing instead, so the page and the scene's static placeholder stay up. Pair it with
 * `createRenderer` (Warmup.tsx), which turns a failed context into an error React can catch.
 */
export class SceneBoundary extends Component<{ onError?: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError?.();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
