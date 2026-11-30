import { useId } from 'react';
import { cn } from 'cn';

// Language flags for the popup's language menu, drawn inline (no image requests). Each fills a
// 3:2 box and is cropped to it.
type FlagProps = { className?: string };

const box = (className?: string) =>
  cn('h-3.5 w-5 shrink-0 overflow-hidden rounded-[3px] ring-1 ring-black/20', className);

export function FlagGb({ className }: FlagProps) {
  const id = useId();
  return (
    <svg viewBox="0 0 60 30" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className={box(className)}>
      <clipPath id={`${id}t`}>
        <path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" />
      </clipPath>
      <path d="M0,0 v30 h60 v-30 z" fill="#012169" />
      <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
      <path d="M0,0 L60,30 M60,0 L0,30" clipPath={`url(#${id}t)`} stroke="#c8102e" strokeWidth="4" />
      <path d="M30,0 v30 M0,15 h60" stroke="#fff" strokeWidth="10" />
      <path d="M30,0 v30 M0,15 h60" stroke="#c8102e" strokeWidth="6" />
    </svg>
  );
}

export function FlagRu({ className }: FlagProps) {
  return (
    <svg viewBox="0 0 3 2" preserveAspectRatio="none" aria-hidden="true" className={box(className)}>
      <rect width="3" height="2" fill="#fff" />
      <rect y="0.667" width="3" height="0.667" fill="#0039a6" />
      <rect y="1.333" width="3" height="0.667" fill="#d52b1e" />
    </svg>
  );
}

export function FlagUa({ className }: FlagProps) {
  return (
    <svg viewBox="0 0 3 2" preserveAspectRatio="none" aria-hidden="true" className={box(className)}>
      <rect width="3" height="1" fill="#0057b7" />
      <rect y="1" width="3" height="1" fill="#ffd700" />
    </svg>
  );
}

export function FlagEs({ className }: FlagProps) {
  return (
    <svg viewBox="0 0 3 2" preserveAspectRatio="none" aria-hidden="true" className={box(className)}>
      <rect width="3" height="2" fill="#aa151b" />
      <rect y="0.5" width="3" height="1" fill="#f1bf00" />
    </svg>
  );
}

// Brazil: the green field, yellow rhombus and blue globe (no stars or band at this size).
export function FlagBr({ className }: FlagProps) {
  return (
    <svg viewBox="0 0 30 20" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className={box(className)}>
      <rect width="30" height="20" fill="#009c3b" />
      <path d="M15 2.2 L27.4 10 L15 17.8 L2.6 10 Z" fill="#ffdf00" />
      <circle cx="15" cy="10" r="4.6" fill="#002776" />
    </svg>
  );
}
