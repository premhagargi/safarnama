import type { ButtonHTMLAttributes, ReactNode, Ref } from "react";
import Link from "next/link";
import { cn } from "@/lib/admin/ui/cn";
import { Icon, type AdminIconName } from "./Icon";
import { Spinner } from "./Spinner";
import { AnimatedCheck } from "./AnimatedCheck";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "danger-soft";
export type ButtonSize = "sm" | "md";

const BASE =
  "relative inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg font-medium transition-[background-color,box-shadow,color] duration-quick select-none cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50";

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-brand-crimson text-on-brand shadow-[0_1px_2px_rgb(120_20_40/0.25)] hover:bg-brand-crimson-deep",
  secondary:
    "bg-white text-stone-800 ring-1 ring-inset ring-stone-200 shadow-[0_1px_1px_rgb(28_25_23/0.04)] hover:bg-stone-50 hover:ring-stone-300",
  ghost: "text-stone-600 hover:bg-stone-100 hover:text-stone-900",
  danger: "bg-red-600 text-on-brand shadow-[0_1px_2px_rgb(127_29_29/0.25)] hover:bg-red-700",
  "danger-soft": "bg-white text-red-700 ring-1 ring-inset ring-red-200 hover:bg-red-50",
};

const SIZES: Record<ButtonSize, { text: string; square: string; icon: number }> = {
  sm: { text: "h-7 px-2.5 text-[13px]", square: "h-7 w-7", icon: 14 },
  md: { text: "h-9 px-3.5 text-[13px]", square: "h-9 w-9", icon: 16 },
};

export function buttonClasses({
  variant = "secondary",
  size = "md",
  iconOnly = false,
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  iconOnly?: boolean;
  className?: string;
}): string {
  return cn(BASE, VARIANTS[variant], iconOnly ? SIZES[size].square : SIZES[size].text, className);
}

type CommonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: AdminIconName;
  iconRight?: AdminIconName;
  children?: ReactNode;
};

type ButtonProps = CommonProps &
  ButtonHTMLAttributes<HTMLButtonElement> & {
    loading?: boolean;
    /** Briefly true after the action succeeded: the icon (or label) turns into a drawn tick. */
    done?: boolean;
    /** Briefly true after the action failed: the icon turns into an alert mark with a short nudge. */
    failed?: boolean;
    ref?: Ref<HTMLButtonElement>;
  };

type Phase = "idle" | "loading" | "done" | "failed";

/**
 * The icon slot cross-fades between the button's own icon, a spinner and a
 * tick. All three share one fixed-size cell, so the button never changes
 * width between states.
 */
function StateSlot({ phase, icon, size }: { phase: Phase; icon?: AdminIconName; size: number }) {
  return (
    <span className="oxd-swap-cell" style={{ width: size, height: size }}>
      {icon && (
        <span className="oxd-swap" data-on={phase === "idle" || undefined}>
          <Icon name={icon} size={size} />
        </span>
      )}
      <span className="oxd-swap" data-on={phase === "loading" || undefined}>
        <Spinner size={size} />
      </span>
      <span className="oxd-swap" data-on={phase === "done" || undefined}>
        <AnimatedCheck size={size} drawn={phase === "done"} />
      </span>
      <span className="oxd-swap oxd-nudge" data-on={phase === "failed" || undefined}>
        <Icon name="alert" size={size} />
      </span>
    </span>
  );
}

export function Button({
  variant,
  size = "md",
  icon,
  iconRight,
  loading = false,
  done = false,
  failed = false,
  disabled,
  className,
  children,
  type = "button",
  ...rest
}: ButtonProps) {
  const iconOnly = !children;
  const iconSize = SIZES[size].icon;
  const phase: Phase = loading ? "loading" : failed ? "failed" : done ? "done" : "idle";
  const busy = phase !== "idle";
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      data-phase={phase}
      className={buttonClasses({ variant, size, iconOnly, className })}
      {...rest}
    >
      {icon || iconOnly ? (
        <StateSlot phase={phase} icon={icon} size={iconSize} />
      ) : (
        // Text-only button: the label fades out under a centred spinner/tick, keeping its width.
        <span className="oxd-swap-overlay" aria-hidden={!busy || undefined}>
          <span className="oxd-swap" data-on={phase === "loading" || undefined}>
            <Spinner size={iconSize} />
          </span>
          <span className="oxd-swap" data-on={phase === "done" || undefined}>
            <AnimatedCheck size={iconSize} drawn={phase === "done"} />
          </span>
          <span className="oxd-swap oxd-nudge" data-on={phase === "failed" || undefined}>
            <Icon name="alert" size={iconSize} />
          </span>
        </span>
      )}
      {children && (
        <span className={cn("oxd-label", !icon && busy && "oxd-label-hidden")}>{children}</span>
      )}
      {iconRight && <Icon name={iconRight} size={iconSize} />}
      <span className="sr-only" aria-live="polite">
        {phase === "loading" ? "Working" : phase === "done" ? "Done" : phase === "failed" ? "Didn't work" : ""}
      </span>
    </button>
  );
}

type ButtonLinkProps = CommonProps & {
  href: string;
  className?: string;
  external?: boolean;
  /** File downloads (e.g. CSV exports) must bypass client-side navigation. */
  download?: boolean;
  "aria-label"?: string;
};

export function ButtonLink({
  href,
  variant,
  size = "md",
  icon,
  iconRight,
  className,
  external = false,
  download = false,
  children,
  ...rest
}: ButtonLinkProps) {
  const iconSize = SIZES[size].icon;
  const classes = buttonClasses({ variant, size, iconOnly: !children, className });
  const content = (
    <>
      {icon && <Icon name={icon} size={iconSize} />}
      {children && <span className="oxd-label">{children}</span>}
      {iconRight && <Icon name={iconRight} size={iconSize} />}
    </>
  );
  const newTab = external ? { target: "_blank", rel: "noopener noreferrer" } : {};
  // mailto:, tel:, downloads and off-site links are plain anchors; app routes use client navigation.
  if (download || !href.startsWith("/")) {
    return (
      <a href={href} className={classes} download={download || undefined} {...newTab} {...rest}>
        {content}
      </a>
    );
  }
  return (
    <Link href={href} className={classes} {...newTab} {...rest}>
      {content}
    </Link>
  );
}
