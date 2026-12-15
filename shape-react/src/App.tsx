import { useCallback } from 'react';
import { Toaster } from '@/components/ui/sonner';
import { Button } from '@/components/ui/button';
import { TooltipProvider } from '@/components/ui/tooltip';
import { toast } from 'sonner';
import { ShapeControls } from '@/components/shape-controls';
import { ShapePreview } from '@/components/shape-preview';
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
      <AppShell activeTool="shape" hash={hash}>
        <ToolHeader
          tool="shape"
          title={<ToolTitle>Shape</ToolTitle>}
          description="Choose a visual style, adjust its tokens and export them to code."
          action={(
            <Button variant="default" onClick={handleShare}>
              Share Config
            </Button>
          )}
        />

        {/* Main layout: controls + preview */}
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,520px)_minmax(0,1fr)] gap-6 mb-8">
          <div>
            <ShapeControls />
          </div>
          <div>
            <h3 className="text-body-s font-semibold mb-3">Preview</h3>
            <ShapePreview />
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
