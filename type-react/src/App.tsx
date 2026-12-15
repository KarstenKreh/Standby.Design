import { useCallback } from 'react';
import { Toaster } from '@/components/ui/sonner';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { ScaleControls } from '@/components/scale-controls';
import { TypePreview } from '@/components/type-preview';
import { ScaleTable } from '@/components/scale-table';
import { ScaleDiagram } from '@/components/scale-diagram';
import { CodeExport } from '@/components/code-export';
import { useFontLoader } from '@/hooks/use-font-loader';
import { hashSync } from '@/lib/hash-sync';
import { useCurrentHash } from '@core/use-hash';
import { pageShareUrl } from '@core/share-link';
import { AppShell } from '@core/app-shell';
import { ToolHeader, ToolTitle } from '@core/tool-header';

function App() {
  useFontLoader();
  const hash = useCurrentHash(hashSync);

  const handleShare = useCallback(() => {
    const url = pageShareUrl(window.location.origin + window.location.pathname, hash);
    navigator.clipboard.writeText(url).then(() => toast('Share link copied!'));
  }, [hash]);

  return (
    <>
      <AppShell activeTool="type" hash={hash} overflowXHidden>
        <ToolHeader
          tool="type"
          title={<ToolTitle>Type</ToolTitle>}
          description="Choose a ratio and your fonts, and get text sizes that grow with the screen."
          action={(
            <Button variant="default" onClick={handleShare}>
              Share Scale
            </Button>
          )}
        />

        {/* Main layout: controls + preview */}
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,520px)_minmax(0,1fr)] gap-6 mb-8">
          <div className="bg-card border border-border rounded-lg p-4 shrink-0">
            <ScaleControls />
          </div>
          <div className="overflow-visible">
            <TypePreview />
          </div>
        </div>

        {/* Scale Diagram + Table */}
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,220px)_minmax(0,1fr)] gap-6 mb-6">
          <div className="hidden xl:block bg-card border border-border rounded-lg p-4">
            <h2 className="text-body-s font-semibold mb-3">Scale</h2>
            <ScaleDiagram />
          </div>
          <div className="bg-card border border-border rounded-lg p-4">
            <h2 className="text-body-s font-semibold mb-3">Values</h2>
            <ScaleTable />
          </div>
        </div>

        {/* Code Export */}
        <div className="bg-card border border-border rounded-lg p-4 mb-6">
          <CodeExport />
        </div>
      </AppShell>
      <Toaster />
    </>
  );
}

export default App;
