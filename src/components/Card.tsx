import { useId } from 'react';
import type { ComponentPropsWithRef, ReactNode } from 'react';
import { IconArrowBoldRight, IconFile } from 'nucleo-glass';

export interface CardProps extends ComponentPropsWithRef<'article'> {
  title?: string;
  description?: string;
  linkText?: string;
  href?: string;
  icon?: ReactNode;
}

export const Card = ({
  title,
  description,
  linkText,
  href,
  icon,
  children,
  className,
  ref,
  ...props
}: CardProps) => {
  const baseId = useId().replace(/:/g, '');
  const headerIconId = `${baseId}-header`;
  const linkIconId = `${baseId}-link`;

  const hasCustomChildren = children !== undefined;

  const resolvedTitle = title ?? (hasCustomChildren ? undefined : 'Obsidian Dossier');
  const resolvedDescription =
    description ??
    (hasCustomChildren
      ? undefined
      : 'A restrained smoked-glass surface framed with a delicate 1px hairline border, built to keep focus on the essentials.');
  const resolvedLinkText = linkText ?? (hasCustomChildren ? undefined : 'View details');
  const resolvedHref = href ?? '#';

  const resolvedIcon =
    icon === undefined && !hasCustomChildren ? (
      <IconFile
        size={22}
        uniqueId={headerIconId}
        aria-hidden="true"
        className="shrink-0"
      />
    ) : (
      icon
    );

  const classes = [
    'surface-obsidian group flex w-full flex-col rounded-md p-6',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <article ref={ref} className={classes} {...props}>
      {resolvedIcon && (
        <div className="mb-5 flex h-10 w-10 items-center justify-center rounded-md border border-line bg-base/55 transition-colors duration-200 group-hover:border-line-hover">
          {resolvedIcon}
        </div>
      )}

      {resolvedTitle && (
        <h3 className="font-display text-lg font-bold tracking-[-0.01em] text-ink">
          {resolvedTitle}
        </h3>
      )}

      {resolvedDescription && (
        <p className="mt-2.5 font-sans text-sm leading-relaxed text-ink-muted">
          {resolvedDescription}
        </p>
      )}

      {children}

      {resolvedLinkText && (
        <div className="mt-6 border-t border-line pt-4 transition-colors duration-200 group-hover:border-line-hover">
          <a
            href={resolvedHref}
            className="group/link inline-flex items-center gap-2 font-sans text-sm font-medium leading-tight text-ink-muted transition-colors duration-200 hover:text-ink"
          >
            <span className="border-b border-line-strong pb-0.5 transition-colors duration-200 group-hover/link:border-rule">
              {resolvedLinkText}
            </span>
            <IconArrowBoldRight
              size={16}
              uniqueId={linkIconId}
              aria-hidden="true"
              className="shrink-0"
            />
          </a>
        </div>
      )}
    </article>
  );
};

export default Card;
