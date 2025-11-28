import { Iteration } from "@/lib/repairLoop";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, XCircle, AlertCircle } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";

interface IterationViewProps {
  iteration: Iteration;
}

export const IterationView = ({ iteration }: IterationViewProps) => {
  const getStatusIcon = () => {
    if (iteration.success) {
      return <CheckCircle2 className="h-5 w-5 text-success" />;
    }
    if (iteration.parsedError) {
      return <XCircle className="h-5 w-5 text-destructive" />;
    }
    return <AlertCircle className="h-5 w-5 text-warning" />;
  };

  const getStatusBadge = () => {
    if (iteration.success) {
      return <Badge className="bg-success text-success-foreground">Success</Badge>;
    }
    if (iteration.patch) {
      return <Badge className="bg-warning text-warning-foreground">Patched</Badge>;
    }
    return <Badge variant="destructive">Failed</Badge>;
  };

  return (
    <Card className="bg-card">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {getStatusIcon()}
            <CardTitle>Iteration {iteration.iterationNumber + 1}</CardTitle>
          </div>
          {getStatusBadge()}
        </div>
        <CardDescription>
          Execution time: {iteration.executionResult.executionTime}ms
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="output" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="output">Output</TabsTrigger>
            <TabsTrigger value="error">Error</TabsTrigger>
            <TabsTrigger value="patch">Patch</TabsTrigger>
            <TabsTrigger value="code">Code</TabsTrigger>
          </TabsList>

          <TabsContent value="output" className="mt-4">
            <ScrollArea className="h-[200px] w-full rounded-md border border-border bg-code-bg p-4">
              <pre className="text-sm text-foreground font-mono">
                {iteration.executionResult.stdout || "(No output)"}
              </pre>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="error" className="mt-4">
            <ScrollArea className="h-[200px] w-full rounded-md border border-border bg-code-bg p-4">
              {iteration.parsedError ? (
                <div className="space-y-2">
                  <div className="text-destructive font-semibold">
                    {iteration.parsedError.errorType}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {iteration.parsedError.message}
                  </div>
                  {iteration.parsedError.lineNumber && (
                    <div className="text-sm text-muted-foreground">
                      Line: {iteration.parsedError.lineNumber}
                    </div>
                  )}
                  {iteration.parsedError.codeSnippet && (
                    <pre className="text-xs text-foreground font-mono mt-2 p-2 bg-background rounded">
                      {iteration.parsedError.codeSnippet}
                    </pre>
                  )}
                </div>
              ) : (
                <pre className="text-sm text-muted-foreground font-mono">
                  {iteration.executionResult.stderr || "(No errors)"}
                </pre>
              )}
            </ScrollArea>
          </TabsContent>

          <TabsContent value="patch" className="mt-4">
            <ScrollArea className="h-[200px] w-full rounded-md border border-border bg-code-bg p-4">
              {iteration.patch ? (
                <div className="space-y-3">
                  <div className="text-sm text-success font-semibold">
                    {iteration.patch.explanation}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Confidence: {(iteration.patch.confidence * 100).toFixed(0)}%
                  </div>
                  <pre className="text-xs text-foreground font-mono whitespace-pre-wrap">
                    {iteration.patch.diff}
                  </pre>
                </div>
              ) : (
                <div className="text-sm text-muted-foreground">
                  No patch generated for this iteration
                </div>
              )}
            </ScrollArea>
          </TabsContent>

          <TabsContent value="code" className="mt-4">
            <ScrollArea className="h-[200px] w-full rounded-md border border-border bg-code-bg p-4">
              <pre className="text-xs text-foreground font-mono">
                {iteration.inputCode}
              </pre>
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
};
