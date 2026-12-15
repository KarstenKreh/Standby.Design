import { ToolIcon, type ToolKey } from './tool-figures';

export type Tool = 'home' | ToolKey;

interface ToolNavProps {
  activeTool: Tool;
  hash: string;
}

const DEV_PORTS: Record<string, number> = { color: 5177, type: 5174, system: 5175, shape: 5176, symbol: 5178, space: 5179, role: 5180, motion: 5181 };

export function toolUrl(key: Tool, hash = ''): string {
  if (key === 'home') return '/';
  const base = import.meta.env.DEV ? `http://localhost:${DEV_PORTS[key]}/${key}/` : `/${key}/`;
  return hash ? `${base}#${hash}` : base;
}

const tools: { key: ToolKey; label: string }[] = [
  { key: 'color', label: 'Color' },
  { key: 'motion', label: 'Motion' },
  { key: 'role', label: 'Role' },
  { key: 'shape', label: 'Shape' },
  { key: 'space', label: 'Space' },
  { key: 'symbol', label: 'Symbol' },
  { key: 'type', label: 'Type' },
];

const systemTool = { key: 'system' as const, label: 'System' };

function NavLink({ tool, activeTool, hash, className }: {
  tool: { key: ToolKey; label: string };
  activeTool: Tool;
  hash: string;
  className?: string;
}) {
  const isActive = tool.key === activeTool;
  return (
    <a
      href={isActive ? undefined : toolUrl(tool.key, hash)}
      data-tool={tool.key}
      className={`flex flex-col items-center gap-1 rounded-lg px-0.5 py-2 text-caption font-medium transition-colors ${
        isActive
          ? 'bg-tool-surface text-foreground'
          : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
      } ${className || ''}`}
      aria-current={isActive ? 'page' : undefined}
    >
      <ToolIcon tool={tool.key} className={`size-5 ${isActive ? 'text-tool-figure' : ''}`} />
      {tool.label}
    </a>
  );
}

export function DesktopToolNav({ activeTool, hash }: ToolNavProps) {
  return (
    <nav className="flex flex-col w-14 shrink-0 pt-1">
      {/* Home */}
      <a
        href={toolUrl('home')}
        className="flex flex-col items-center gap-1 rounded-lg px-0.5 py-2 text-caption font-medium text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors mb-1"
      >
        <ToolIcon tool="home" className="size-5" />
        Home
      </a>

      {/* Divider */}
      <div className="h-px bg-border mx-2 mb-1" />

      {/* Tools */}
      <div className="flex flex-col gap-1 flex-1">
        {tools.map((tool) => (
          <NavLink key={tool.key} tool={tool} activeTool={activeTool} hash={hash} />
        ))}
      </div>

      {/* Divider */}
      <div className="h-px bg-border mx-2 my-1" />

      {/* System — bottom CTA */}
      <NavLink tool={systemTool} activeTool={activeTool} hash={hash} />
    </nav>
  );
}

export function MobileToolNav({ activeTool, hash }: ToolNavProps) {
  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 flex justify-around items-center bg-background/95 backdrop-blur border-t border-border px-1 py-1 safe-bottom">
      {[...tools, systemTool].map((tool) => (
        <NavLink key={tool.key} tool={tool} activeTool={activeTool} hash={hash} className="min-w-0 max-w-18 flex-1 max-[25rem]:tracking-tighter" />
      ))}
    </nav>
  );
}
