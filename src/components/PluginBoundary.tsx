import { Component, Suspense, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Spinner } from '@/components/ui/spinner';
import { cn } from 'cn';

/** What a plugin draws: a failure in it takes its own place only, not the app. */
export function PluginBoundary({ id, name, children }: { id: string; name: string; children: ReactNode }) {
  return (
    // The attribute marks what is the plugin's (PluginSection looks for it); the box itself is not laid out.
    <div data-plugin={id} className="contents">
      <Catch fallback={<Failed name={name} />}>
        <Suspense fallback={<Spinner className="m-4" />}>{children}</Suspense>
      </Catch>
    </div>
  );
}

/** The part of a card that belongs to the plugins (a slot's nodes), with its divider. Not shown while every plugin
    renders nothing: their wrappers are there all the same, so `:empty` would not tell. */
export function PluginSection({ nodes, className }: { nodes: ReactNode[]; className?: string }) {
  if (nodes.length === 0) return null;
  return <div className={cn('space-y-2 border-t pt-2 not-has-[>[data-plugin]>*]:hidden', className)}>{nodes}</div>;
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
