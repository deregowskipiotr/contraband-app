import { useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { IconArrowBoldRight, IconKey, IconLock } from 'nucleo-glass';

import { Button } from '@/components/Button';
import { copy } from '@/copy';
import { isValidCode, normalizeCode } from '@/domain/codes';
import type { AppErrorCode, Role } from '@/domain/types';
import { useFocusOnPhaseChange } from '@/hooks/useFocusOnPhaseChange';

export interface LandingScreenProps {
  error: AppErrorCode | null;
  busy: boolean;
  onCreateRoom: (creatorRole: Role) => Promise<void>;
  onJoinRoom: (code: string) => Promise<void>;
  onClearError: () => void;
}

export const LandingScreen = ({
  error,
  busy,
  onCreateRoom,
  onJoinRoom,
  onClearError,
}: LandingScreenProps) => {
  const baseId = useId().replace(/:/g, '');
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const [selectedRole, setSelectedRole] = useState<Role>('teacher');
  const [codeInput, setCodeInput] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useFocusOnPhaseChange(headingRef, 'landing');

  const errorMessage = localError ?? (error ? copy.errors[error] : null);

  const handleJoinSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = normalizeCode(codeInput);
    if (!isValidCode(normalized)) {
      setLocalError(copy.landing.invalidCode);
      return;
    }
    setLocalError(null);
    await onJoinRoom(normalized);
  };

  return (
    <div className="my-auto flex flex-col gap-10 py-6">
      <header className="flex flex-col gap-3 border-b border-line pb-6">
        <p className="label">{copy.brand.subtitle}</p>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="font-display text-[length:var(--text-display)] font-bold tracking-[-0.02em] text-ink outline-none"
        >
          {copy.brand.wordmark}
        </h1>
        <p className="max-w-2xl text-base leading-relaxed text-ink-muted">
          {copy.brand.tagline}
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-12">
        <section
          aria-label={copy.landing.startHeading}
          className="surface-obsidian flex flex-col justify-between gap-6 rounded-sm p-6 lg:col-span-7"
        >
          <div className="flex flex-col gap-4">
            <h2 className="font-display text-xl font-bold text-ink">
              {copy.landing.startHeading}
            </h2>

            <fieldset className="flex flex-col gap-2.5">
              <legend className="label mb-2">{copy.landing.chooseRoleLabel}</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {(['teacher', 'student'] as const).map((roleOption) => {
                  const selected = selectedRole === roleOption;
                  return (
                    <button
                      key={roleOption}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        setSelectedRole(roleOption);
                        setLocalError(null);
                        onClearError();
                      }}
                      className={[
                        'flex cursor-pointer flex-col gap-1.5 rounded-sm border p-4 text-left transition-colors duration-150 ease-out',
                        selected
                          ? 'border-cherry-bright/65 bg-cherry-wash/70 text-ink'
                          : 'border-line bg-base/50 text-ink-muted hover:border-line-hover hover:text-ink',
                      ].join(' ')}
                    >
                      <span className="font-display text-base font-bold text-ink">
                        {copy.roles[roleOption]}
                      </span>
                      <span className="text-xs leading-relaxed text-ink-muted">
                        {roleOption === 'teacher'
                          ? copy.roles.teacherDescription
                          : copy.roles.studentDescription}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </div>

          <Button
            variant="primary"
            size="lg"
            disabled={busy}
            icon={
              <IconKey
                size={20}
                uniqueId={`${baseId}-create`}
                aria-hidden="true"
                className="shrink-0"
              />
            }
            onClick={() => {
              setLocalError(null);
              void onCreateRoom(selectedRole);
            }}
            className="w-full sm:w-auto sm:self-start"
          >
            {busy ? copy.landing.startingButton : copy.landing.startButton}
          </Button>
        </section>

        <section
          aria-label={copy.landing.joinHeading}
          className="surface-obsidian flex flex-col justify-between gap-6 rounded-sm p-6 lg:col-span-5"
        >
          <form onSubmit={(e) => void handleJoinSubmit(e)} className="flex flex-col gap-4">
            <h2 className="font-display text-xl font-bold text-ink">
              {copy.landing.joinHeading}
            </h2>

            <div className="flex flex-col gap-2">
              <label htmlFor={`${baseId}-code`} className="label">
                {copy.landing.codeLabel}
              </label>
              <input
                id={`${baseId}-code`}
                type="text"
                autoComplete="off"
                spellCheck={false}
                placeholder={copy.landing.codePlaceholder}
                value={codeInput}
                onChange={(event) => {
                  setCodeInput(event.target.value.toUpperCase());
                  if (localError) {
                    setLocalError(null);
                  }
                  if (error) {
                    onClearError();
                  }
                }}
                className="min-h-12 w-full rounded-sm border border-line-strong bg-base/75 px-4 py-2.5 font-display text-lg font-bold tracking-[0.12em] uppercase text-ink placeholder:text-ink-subtle/60 focus:border-rule"
              />
            </div>

            <Button
              type="submit"
              variant="secondary"
              size="lg"
              disabled={busy}
              icon={
                <IconArrowBoldRight
                  size={18}
                  uniqueId={`${baseId}-join`}
                  aria-hidden="true"
                  className="shrink-0"
                />
              }
              className="w-full"
            >
              {busy ? copy.landing.joiningButton : copy.landing.joinButton}
            </Button>
          </form>

          <div
            role="status"
            aria-live="polite"
            className="min-h-6 text-sm text-cherry-bright"
          >
            {errorMessage && (
              <span className="inline-flex items-center gap-2">
                <IconLock
                  size={16}
                  uniqueId={`${baseId}-err`}
                  aria-hidden="true"
                  className="shrink-0"
                />
                <span>{errorMessage}</span>
              </span>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
