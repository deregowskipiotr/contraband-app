import { copy } from '@/copy';
import { oppositeRole } from '@/domain/constants';
import type { Role, SceneDef } from '@/domain/types';

export interface ScenePanelProps {
  scene: SceneDef;
  myRole: Role;
  headingRef?: React.RefObject<HTMLHeadingElement | null>;
}

export const ScenePanel = ({ scene, myRole, headingRef }: ScenePanelProps) => {
  const partnerRole = oppositeRole(myRole);

  return (
    <section
      aria-label={copy.round.sceneHeading}
      className="surface-obsidian flex flex-col gap-3.5 rounded-sm p-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3">
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="font-display text-xl font-bold tracking-[-0.01em] text-ink outline-none"
        >
          {scene.title}
        </h1>
        <span className="label text-ink-subtle">
          {copy.round.grammarFocusLabel}: {scene.grammarFocus}
        </span>
      </div>

      <p className="text-sm leading-relaxed text-ink-muted">{scene.setting}</p>

      <div className="grid gap-2.5 sm:grid-cols-2">
        <div className="rounded-sm border border-cherry-bright/35 bg-cherry-wash/60 p-3">
          <p className="label text-cherry-bright">
            {copy.round.yourRoleLabel} ({copy.roles[myRole]})
          </p>
          <p className="mt-1 text-sm leading-snug text-ink">{scene.roles[myRole]}</p>
        </div>

        <div className="rounded-sm border border-line bg-base/45 p-3">
          <p className="label">
            {copy.round.partnerRoleLabel} ({copy.roles[partnerRole]})
          </p>
          <p className="mt-1 text-sm leading-snug text-ink-muted">
            {scene.roles[partnerRole]}
          </p>
        </div>
      </div>

      <div className="border-t border-line pt-3">
        <p className="label">{copy.round.openingLineLabel}</p>
        <p className="mt-1 font-display text-sm italic leading-relaxed text-ink">
          &ldquo;{scene.openingLine}&rdquo;
        </p>
      </div>
    </section>
  );
};
