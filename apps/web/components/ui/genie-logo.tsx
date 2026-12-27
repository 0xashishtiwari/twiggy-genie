/**
 * Twiggy Genie logo mark: a serving cloche (the food Genie delivers)
 * crowned with a magic spark and dust trails (the genie). Drawn as a
 * single filled glyph in `currentColor`, so it stays crisp from 14px
 * inline icons to app tiles and tints to whatever tile it sits on.
 * Always decorative — adjacent wordmarks/links carry the accessible
 * name — hence `aria-hidden`: size it with `className` (e.g. `size-5`).
 */
export function GenieLogo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {/* Magic spark */}
      <path d="M18.6 2.1 L19.35 3.65 L20.9 4.4 L19.35 5.15 L18.6 6.7 L17.85 5.15 L16.3 4.4 L17.85 3.65 Z" />
      {/* Magic dust */}
      <circle cx="5.6" cy="5.4" r="1.05" />
      <circle cx="8.2" cy="3.4" r="0.7" />
      {/* Cloche knob */}
      <circle cx="12" cy="8.9" r="1.75" />
      {/* Cloche dome */}
      <path d="M4.8 17.6 A7.2 7.2 0 0 1 19.2 17.6 Z" />
      {/* Serving plate */}
      <rect x="3" y="19.1" width="18" height="2.3" rx="1.15" />
    </svg>
  );
}
