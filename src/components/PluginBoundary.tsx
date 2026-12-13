import { Component, Suspense, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Spinner } from '@/components/ui/spinner';

/** What a plugin draws: a failure in it takes its own place only, not the app. */
export function PluginBoundary({ id, name, children }: { id: string; name: string; children: ReactNode }) {
  return (
    // The attribute is what a third-party plugin's styles are scoped to; the box itself is not laid out.
    <div data-plugin={id} className="contents">
      <Catch fallback={<Failed name={name} />}>
        <Suspense fallback={<Spinner className="m-4" />}>{children}</Suspense>
      </Catch>
    </div>
  );
}

function Failed({ name }: { name: string }) {
  const { t } = useTranslation();
  return <div className="p-2 text-xs text-destructive">{t('plugins.crashed', { name })}</div>;
}

class Catch extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
