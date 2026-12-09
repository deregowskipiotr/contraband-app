import { useId } from 'react';
import { IconClipboardCheck, IconKey, IconLock, IconTriangleWarning } from 'nucleo-glass';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { AppShell } from '@/components/layout/AppShell';
import { copy } from '@/copy';

export const App = () => {
  const baseId = useId().replace(/:/g, '');

  return (
    <AppShell className="justify-center gap-10">
      <header className="flex flex-col gap-3 border-b border-line pb-6">
        <p className="label">{copy.foundationPreview.eyebrow}</p>
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h1 className="font-display text-display font-bold tracking-[-0.02em] text-ink">
            {copy.brand.wordmark}
          </h1>
          <span className="label text-ink-muted">{copy.brand.subtitle}</span>
        </div>
        <p className="max-w-2xl text-ink-muted">{copy.foundationPreview.body}</p>
      </header>

      <section aria-label="Component preview" className="grid gap-8 md:grid-cols-2">
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="primary"
              size="lg"
              icon={
                <IconKey
                  size={20}
                  uniqueId={`${baseId}-primary`}
                  aria-hidden="true"
                  className="shrink-0"
                />
              }
            >
              {copy.foundationPreview.primaryAction}
            </Button>

            <Button
              variant="secondary"
              size="md"
              icon={
                <IconLock
                  size={18}
                  uniqueId={`${baseId}-secondary`}
                  aria-hidden="true"
                  className="shrink-0"
                />
              }
            >
              {copy.foundationPreview.secondaryAction}
            </Button>

            <Button variant="ghost" size="md" icon={null}>
              {copy.foundationPreview.ghostAction}
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 rounded-sm border border-seized/40 bg-seized/10 px-3 py-1.5 text-xs font-semibold tracking-[0.12em] uppercase text-seized">
              <IconClipboardCheck
                size={16}
                uniqueId={`${baseId}-seized`}
                aria-hidden="true"
                className="icon-glass-seized shrink-0"
              />
              {copy.foundationPreview.seizedStamp}
            </span>

            <span className="inline-flex items-center gap-2 rounded-sm border border-penalty/40 bg-penalty/10 px-3 py-1.5 text-xs font-semibold tracking-[0.12em] uppercase text-penalty">
              <IconTriangleWarning
                size={16}
                uniqueId={`${baseId}-penalty`}
                aria-hidden="true"
                className="icon-glass-penalty shrink-0"
              />
              {copy.foundationPreview.penaltyStamp}
            </span>
          </div>
        </div>

        <Card
          title={copy.foundationPreview.cardTitle}
          description={copy.foundationPreview.cardDescription}
          linkText={copy.foundationPreview.cardLink}
          href="#main"
          className="max-w-md"
        />
      </section>
    </AppShell>
  );
};

export default App;
