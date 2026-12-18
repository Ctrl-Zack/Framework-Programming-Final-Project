import { Component, type ReactNode } from 'react';
import { useLiteStore } from '@/stores/lite';

type Props = { fallback: ReactNode; children: ReactNode };

/**
 * Error boundary around 3D (FRONTEND_PLAN 5.4): a WebGL or model loading error shows the
 * fallback and switches the whole visit to Lite mode, with a toast.
 */
export class ThreeBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    useLiteStore.getState().fail();
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
