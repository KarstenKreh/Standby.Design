import type { ReactNode } from 'react';
import { ToolFigure, type ToolKey } from './tool-figures';

interface ToolHeaderProps {
  tool: ToolKey;
  title: ReactNode;
  description: ReactNode;
  action: ReactNode;
  wideTitle?: boolean;
}

export function ToolHeader({ tool, title, description, action, wideTitle = false }: ToolHeaderProps) {
  return (
    <header className="mb-6 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 md:gap-x-5 md:gap-y-1">
      <div data-tool={tool} className="grid size-13 place-items-center rounded-xl bg-tool-surface md:row-span-2 md:size-18 md:rounded-2xl">
        <ToolFigure tool={tool} className="size-12 md:size-16" />
      </div>
      <div className={wideTitle ? 'col-span-2 md:col-span-1' : undefined}>{title}</div>
      <div className={wideTitle ? 'order-1 col-span-3 md:order-none md:col-span-1 md:row-span-2' : 'md:row-span-2'}>{action}</div>
      <p className="col-span-3 max-w-3xl text-body-s text-muted-foreground md:col-span-1 md:col-start-2">{description}</p>
    </header>
  );
}

export function ToolTitle({ children }: { children: ReactNode }) {
  return <h1 className="text-h4 font-semibold leading-tight">{children}</h1>;
}
