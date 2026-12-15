import { useRef, type MouseEvent } from 'react';
import { ToolIcon, type ToolKey } from './tool-figures';

export interface LauncherEntry {
  key: ToolKey | 'home';
  label: string;
  href: string;
}

export function ToolLauncher({ entries, activeKey }: { entries: LauncherEntry[]; activeKey: LauncherEntry['key'] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const active = entries.find((entry) => entry.key === activeKey) ?? entries[0];
  const open = () => {
    dialog.current?.showModal();
    dialog.current?.querySelector<HTMLElement>('[aria-current]')?.focus();
  };
  const close = () => dialog.current?.close();
  const closeFromBackdrop = (event: MouseEvent) => {
    if (event.target === dialog.current) close();
  };

  return (
    <div className="md:hidden">
      <button
        type="button"
        data-tool={active.key}
        onClick={open}
        aria-haspopup="dialog"
        aria-label={`${active.label}, switch tool`}
        className="tool-launcher-trigger"
      >
        <ToolIcon tool={active.key} className="size-5 text-tool-figure" />
        {active.label}
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-4 text-muted-foreground">
          <path d="m18 15-6-6-6 6" />
        </svg>
      </button>

      <dialog ref={dialog} onClick={closeFromBackdrop} aria-label="Switch tool" className="tool-launcher">
        <nav aria-label="Tools" className="p-2">
          <ul className="grid grid-cols-3 gap-1">
            {entries.map((entry) => {
              const isActive = entry.key === active.key;
              return (
                <li key={entry.key}>
                  <a
                    href={entry.href}
                    data-tool={entry.key}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={(event) => {
                      if (isActive) event.preventDefault();
                      close();
                    }}
                    className="tool-launcher-tile"
                  >
                    <ToolIcon tool={entry.key} className="size-7 text-tool-figure" />
                    {entry.label}
                  </a>
                </li>
              );
            })}
          </ul>
          <button type="button" onClick={close} aria-label="Close" className="tool-launcher-close">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true" className="size-5">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </nav>
      </dialog>
    </div>
  );
}
