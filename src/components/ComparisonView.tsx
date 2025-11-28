import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CodeEditor } from "@/components/CodeEditor";
import { Button } from "@/components/ui/button";
import { Copy, Check } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";

interface ComparisonViewProps {
  originalCode: string;
  finalCode: string;
  language?: string;
  onApplyFix?: (code: string) => void;
}

export const ComparisonView = ({ originalCode, finalCode, language = "python", onApplyFix }: ComparisonViewProps) => {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();


  const handleCopy = () => {
    navigator.clipboard.writeText(finalCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({
      title: "Copied!",
      description: "Fixed code copied to clipboard",
    });
  };

  const handleApplyFix = () => {
    if (onApplyFix && finalCode) {
      // Ensure we're applying the actual fixed code, not the original
      if (finalCode.trim() !== originalCode.trim()) {
        onApplyFix(finalCode);
        toast({
          title: "Fix Applied ✓",
          description: "The corrected code has been applied to the editor",
        });
      } else {
        toast({
          title: "No Changes",
          description: "The code is already correct - no fixes needed",
          variant: "default",
        });
      }
    }
  };

  // Show message if codes are the same
  const codesAreSame = originalCode.trim() === finalCode.trim();

  return (
    <div className="space-y-4">
      {codesAreSame && (
        <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-4 text-sm text-yellow-600 dark:text-yellow-400">
          <strong>Note:</strong> The code executed successfully without errors, so no fixes were needed. Both sides show the same code.
        </div>
      )}
      
      <div className="flex justify-end gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={handleCopy}
          className="gap-2"
          disabled={codesAreSame}
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? "Copied!" : "Copy Fixed Code"}
        </Button>
        {onApplyFix && !codesAreSame && (
          <Button
            size="sm"
            onClick={handleApplyFix}
            className="gap-2"
          >
            Apply Fix to Editor
          </Button>
        )}
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="bg-card">
          <CardHeader>
            <CardTitle className="text-lg">Original Code (Your Input)</CardTitle>
          </CardHeader>
          <CardContent>
            <CodeEditor
              value={originalCode}
              onChange={() => {}}
              readOnly={true}
              height="400px"
              language={language}
            />
          </CardContent>
        </Card>

        <Card className={`bg-card ${codesAreSame ? '' : 'border-primary/20'}`}>
          <CardHeader>
            <CardTitle className={`text-lg ${codesAreSame ? '' : 'text-primary'}`}>
              {codesAreSame ? 'Final Code (No Changes Needed)' : 'Fixed Code (Corrected)'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <CodeEditor
              value={finalCode}
              onChange={() => {}}
              readOnly={true}
              height="400px"
              language={language}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
