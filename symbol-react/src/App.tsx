import { useCallback } from 'react';
import { Toaster } from '@/components/ui/sonner';
import { Button } from '@/components/ui/button';
import { TooltipProvider } from '@/components/ui/tooltip';
import { toast } from 'sonner';
import { SymbolControls } from '@/components/symbol-controls';
import { SymbolPreview } from '@/components/symbol-preview';
import { CodeExport } from '@/components/code-export';
import { AppShell } from '@core/app-shell';
import { ToolHeader, ToolTitle } from '@core/tool-header';
import { useCurrentHash } from '@core/use-hash';
import { pageShareUrl } from '@core/share-link';
import { hashSync } from '@/lib/hash-sync';

function App() {
  const hash = useCurrentHash(hashSync);

  const handleShare = useCallback(() => {
    const url = pageShareUrl(window.location.origin + window.location.pathname, hash);
    navigator.clipboard.writeText(url).then(() => toast('Share link copied!'));
  }, [hash]);

  return (
    <TooltipProvider>
      <AppShell activeTool="symbol" hash={hash}>
        <ToolHeader
          tool="symbol"
          title={<ToolTitle>Symbol</ToolTitle>}
          description="Find the icon set that fits your brand, with matching sizes."
          action={(
            <Button variant="default" onClick={handleShare}>
              Share Config
            </Button>
          )}
        />

        {/* Main layout: controls + preview */}
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,520px)_minmax(0,1fr)] gap-6 mb-8">
          <div>
            <SymbolControls />
          </div>
          <div>
            <h3 className="text-body-s font-semibold mb-3">Preview</h3>
            <SymbolPreview />
          </div>
        </div>

        {/* Code Export */}
        <div className="bg-card border border-border rounded-lg p-4 mb-6">
          <CodeExport />
        </div>
      </AppShell>
      <Toaster />
    </TooltipProvider>
  );
}

export default App;
