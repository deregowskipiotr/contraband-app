import { useId } from 'react';
import type { ComponentPropsWithRef, ReactNode } from 'react';
import { IconSparkle } from 'nucleo-glass';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';
export type ButtonSize = 'md' | 'lg';

export interface ButtonProps extends ComponentPropsWithRef<'button'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: [
    'icon-glass-on-cherry',
    'border border-line-strong bg-cherry text-ink shadow-smoke',
    'transition-colors duration-200 ease-out',
    'hover:border-rule hover:bg-cherry-hover',
    'active:bg-cherry',
  ].join(' '),
  secondary: [
    'surface-obsidian',
    'text-ink/90 hover:text-ink active:bg-smoke-active',
  ].join(' '),
  ghost: [
    'border border-transparent bg-transparent text-ink-muted',
    'transition-colors duration-200 ease-out',
    'hover:border-line hover:bg-smoke hover:text-ink',
    'active:bg-smoke-active',
  ].join(' '),
};

const sizeClasses: Record<ButtonSize, string> = {
  md: 'min-h-11 gap-2.5 px-5 py-2.5 text-sm',
  lg: 'min-h-12 gap-3 px-6 py-3 text-base',
};

export const Button = ({
  children = 'Click me',
  type = 'button',
  variant = 'secondary',
  size = 'md',
  icon,
  disabled,
  'aria-disabled': ariaDisabled,
  className,
  ref,
  onClick,
  ...props
}: ButtonProps) => {
  const iconId = useId().replace(/:/g, '');
  const isDisabled = Boolean(disabled || ariaDisabled === true || ariaDisabled === 'true');

  const classes = [
    'inline-flex items-center justify-center rounded-sm',
    'font-sans font-medium leading-none tracking-[0.01em]',
    'cursor-pointer select-none',
    'disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-45',
    'aria-disabled:pointer-events-none aria-disabled:cursor-not-allowed aria-disabled:opacity-45',
    variantClasses[variant],
    sizeClasses[size],
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const resolvedIcon =
    icon === undefined ? (
      <IconSparkle
        size={size === 'lg' ? 20 : 18}
        uniqueId={iconId}
        aria-hidden="true"
        className="shrink-0"
      />
    ) : (
      icon
    );

  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled}
      aria-disabled={isDisabled || undefined}
      className={classes}
      onClick={isDisabled ? undefined : onClick}
      {...props}
    >
      {resolvedIcon}
      <span>{children}</span>
    </button>
  );
};

export default Button;
