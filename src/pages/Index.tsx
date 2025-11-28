import { useEffect, useMemo, useState } from "react";
import { CodeEditor } from "@/components/CodeEditor";
import { IterationView } from "@/components/IterationView";
import { ComparisonView } from "@/components/ComparisonView";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { RepairLoop, RepairResult } from "@/lib/repairLoop";
import { CodeSandbox } from "@/lib/sandbox";
import { Play, Wrench, Terminal, FileCode2, CheckCircle2, XCircle, Share2, Download, Sparkles } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { buildRepairReport, decodeSharePayload, encodeSharePayload } from "@/lib/sessionUtils";
import { SupportedLanguage, LANGUAGE_CONFIGS, detectLanguage } from "@/lib/languages";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const EXAMPLE_CODE = `def binary_search(arr, target):
    """
    Binary search algorithm to find target in sorted array.
    Returns index of target if found, -1 otherwise.
    """
    left = 0
    right = len(arr) - 1
    
    while left <= right:
        mid = (left + right) // 2
        
        if arr[mid] == target:
            return mid
        elif arr[mid] < target:
            left = mid + 1
        else:
            right = mid - 1
    
    return -1


# Test the function
if __name__ == "__main__":
    numbers = [1, 3, 5, 7, 9, 11, 13, 15]
    result = binary_search(numbers, 7)
    print(f"Found at index: {result}")`;

const SHARE_PARAM = "session";

const Index = () => {
  const [code, setCode] = useState(EXAMPLE_CODE);
  const [stdin, setStdin] = useState("");
  const [maxIterations, setMaxIterations] = useState(3);
  const [language, setLanguage] = useState<SupportedLanguage>("python");
  const [isRunning, setIsRunning] = useState(false);
  const [isRepairing, setIsRepairing] = useState(false);
  const [repairResult, setRepairResult] = useState<RepairResult | null>(null);
  const [quickRunOutput, setQuickRunOutput] = useState<string | null>(null);
  const [aiEnabled, setAiEnabled] = useState(true); // Enable by default with Gemini
  const [aiProvider, setAiProvider] = useState<"openai" | "anthropic" | "gemini" | "custom">("gemini");
  const [aiApiKey, setAiApiKey] = useState("AIzaSyDAgzSdpRqDTrTsVJ2tVVCdbVG-YzJAAvs"); // Pre-filled Gemini API key
  const [aiModel, setAiModel] = useState("gemini-pro");
  const { toast } = useToast();

  // Auto-detect language when code changes
  useEffect(() => {
    const detected = detectLanguage(code);
    if (detected !== language) {
      setLanguage(detected);
    }
  }, [code]);
  useEffect(() => {
    if (repairResult?.telemetry) {
      console.table(repairResult.telemetry);
    }
  }, [repairResult?.telemetry]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const sharedSession = params.get(SHARE_PARAM);

    if (!sharedSession) {
      return;
    }

    try {
      const decoded = decodeSharePayload(sharedSession);
      if (decoded.code) {
        setCode(decoded.code);
      }
      if (typeof decoded.stdin === "string") {
        setStdin(decoded.stdin);
      }
      if (typeof decoded.maxIterations === "number") {
        setMaxIterations(decoded.maxIterations);
      }
      if (decoded.repairResult) {
        setRepairResult(decoded.repairResult);
      }
      toast({
        title: "Shared Session Loaded",
        description: "Recovered session data from shared link.",
      });
    } catch (error) {
      toast({
        title: "Invalid Session Link",
        description: "We couldn't load that session payload.",
        variant: "destructive",
      });
    } finally {
      params.delete(SHARE_PARAM);
      window.history.replaceState({}, "", `${window.location.pathname}${params.toString() ? `?${params}` : ""}`);
    }
  }, [toast]);

  const hasResult = useMemo(() => Boolean(repairResult), [repairResult]);

  const handleExportReport = () => {
    if (!repairResult) {
      return;
    }

    const report = buildRepairReport({ repairResult, maxIterations, stdin });
    const blob = new Blob([report], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const link = document.createElement("a");
    link.href = url;
    link.download = `autofix-report-${timestamp}.md`;
    link.click();
    URL.revokeObjectURL(url);
    toast({
      title: "Report Exported",
      description: "Markdown report downloaded.",
    });
  };

  const handleShareSession = async () => {
    if (!repairResult) {
      return;
    }

    try {
      if (typeof window === "undefined") {
        throw new Error("Window unavailable");
      }

      const encoded = encodeSharePayload({
        code,
        stdin,
        maxIterations,
        repairResult,
      });
      const shareUrl = `${window.location.origin}${window.location.pathname}?${SHARE_PARAM}=${encoded}`;

      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        prompt("Copy session URL", shareUrl);
      }

      toast({
        title: "Session Link Copied",
        description: "Share this link to reproduce the result.",
      });
    } catch (error) {
      toast({
        title: "Share Failed",
        description: "Unable to generate shareable link.",
        variant: "destructive",
      });
    }
  };

  const handleRunOnce = async () => {
    setIsRunning(true);
    setQuickRunOutput(null);
    
    try {
      const sandbox = new CodeSandbox(5000, language);
      const result = await sandbox.execute(code, stdin);
      
      const output = `${result.stdout}${result.stderr ? '\n\nErrors:\n' + result.stderr : ''}`;
      setQuickRunOutput(output);
      
      if (result.exitCode === 0) {
        toast({
          title: "Execution Successful",
          description: "Code ran without errors",
        });
      } else {
        toast({
          title: "Execution Failed",
          description: "Code encountered errors",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Execution Error",
        description: String(error),
        variant: "destructive",
      });
    } finally {
      setIsRunning(false);
    }
  };

  const handleAutoRepair = async () => {
    setIsRepairing(true);
    setRepairResult(null);
    setQuickRunOutput(null);
    
    try {
      // Configure AI if enabled
      const aiConfig = aiEnabled && aiApiKey ? {
        provider: aiProvider,
        apiKey: aiApiKey,
        model: aiModel,
      } : undefined;

      const repairLoop = new RepairLoop(maxIterations, language, null, aiConfig);
      const result = await repairLoop.repair(code, stdin);
      
      setRepairResult(result);
      
      // Don't auto-apply fixes, just show results
      if (result.success) {
        toast({
          title: "Repair Successful! ✓",
          description: result.summary + " Check the comparison view to see the fixed code.",
        });
      } else {
        toast({
          title: "Repair Incomplete",
          description: result.summary,
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Repair Error",
        description: String(error),
        variant: "destructive",
      });
    } finally {
      setIsRepairing(false);
    }
  };

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-center space-y-2 pb-6 border-b border-border">
          <h1 className="text-4xl font-bold text-foreground flex items-center justify-center gap-3">
            <Terminal className="h-10 w-10 text-primary" />
            AI-Supervised Autonomous Debugger
          </h1>
          <p className="text-muted-foreground text-lg">
            Fully local, offline code repair system • Supports Python, JavaScript, TypeScript, Java, C & C++
          </p>
        </div>

        {/* Main Editor Section */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2 space-y-4">
            <Card className="bg-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileCode2 className="h-5 w-5" />
                  Code Editor
                </CardTitle>
                <CardDescription>
                  Write or paste your code below. The system will detect and fix errors automatically.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-2">
                  <Label htmlFor="language">Language:</Label>
                  <Select value={language} onValueChange={(value) => setLanguage(value as SupportedLanguage)}>
                    <SelectTrigger id="language" className="w-[180px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(LANGUAGE_CONFIGS).map(([key, config]) => (
                        <SelectItem key={key} value={key}>
                          {config.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <CodeEditor value={code} onChange={setCode} height="500px" language={LANGUAGE_CONFIGS[language].monacoLanguage} />
              </CardContent>
            </Card>

            {/* Quick Run Output */}
            {quickRunOutput && (
              <Card className="bg-card">
                <CardHeader>
                  <CardTitle className="text-lg">Quick Run Output</CardTitle>
                </CardHeader>
                <CardContent>
                  <pre className="text-sm bg-code-bg p-4 rounded-md border border-border text-foreground font-mono whitespace-pre-wrap">
                    {quickRunOutput}
                  </pre>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Control Panel */}
          <div className="space-y-4">
            <Card className="bg-card">
              <CardHeader>
                <CardTitle>Configuration</CardTitle>
                <CardDescription>Set execution parameters</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="stdin">Standard Input (optional)</Label>
                  <Input
                    id="stdin"
                    placeholder="Input for your program..."
                    value={stdin}
                    onChange={(e) => setStdin(e.target.value)}
                    className="bg-input"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="iterations">Max Repair Iterations</Label>
                  <Input
                    id="iterations"
                    type="number"
                    min="1"
                    max="10"
                    value={maxIterations}
                    onChange={(e) => setMaxIterations(parseInt(e.target.value) || 3)}
                    className="bg-input"
                  />
                </div>

                {/* AI Configuration */}
                <div className="space-y-3 pt-4 border-t border-border">
                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id="aiEnabled"
                      checked={aiEnabled}
                      onChange={(e) => setAiEnabled(e.target.checked)}
                      className="rounded"
                    />
                    <Label htmlFor="aiEnabled" className="font-semibold">
                      Enable AI-Powered Fixes
                    </Label>
                  </div>
                  
                  {aiEnabled && (
                    <div className="space-y-3 pl-6">
                      <div className="space-y-2">
                        <Label htmlFor="aiProvider">AI Provider</Label>
                        <Select value={aiProvider} onValueChange={(value) => setAiProvider(value as "openai" | "anthropic" | "gemini" | "custom")}>
                          <SelectTrigger id="aiProvider" className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="gemini">Google Gemini</SelectItem>
                            <SelectItem value="openai">OpenAI (GPT)</SelectItem>
                            <SelectItem value="anthropic">Anthropic (Claude)</SelectItem>
                            <SelectItem value="custom">Custom API</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="aiApiKey">API Key</Label>
                        <Input
                          id="aiApiKey"
                          type="password"
                          placeholder="Enter your API key..."
                          value={aiApiKey}
                          onChange={(e) => setAiApiKey(e.target.value)}
                          className="bg-input"
                        />
                        <p className="text-xs text-muted-foreground">
                          Your API key is stored locally and never sent to our servers
                        </p>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="aiModel">Model</Label>
                        <Input
                          id="aiModel"
                          placeholder={aiProvider === "gemini" ? "gemini-pro, gemini-1.5-pro" : aiProvider === "openai" ? "gpt-4o-mini, gpt-4" : aiProvider === "anthropic" ? "claude-3-haiku, claude-3-sonnet" : "your-model"}
                          value={aiModel}
                          onChange={(e) => setAiModel(e.target.value)}
                          className="bg-input"
                        />
                        <p className="text-xs text-muted-foreground">
                          {aiProvider === "gemini" && "Recommended: gemini-pro (free tier) or gemini-1.5-pro (better quality)"}
                          {aiProvider === "openai" && "Recommended: gpt-4o-mini (fast & cheap) or gpt-4 (better quality)"}
                          {aiProvider === "anthropic" && "Recommended: claude-3-haiku (fast) or claude-3-sonnet (better quality)"}
                          {aiProvider === "custom" && "Enter your custom model name"}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-4 space-y-2">
                  <Button
                    onClick={handleRunOnce}
                    disabled={isRunning || isRepairing}
                    className="w-full bg-secondary hover:bg-secondary/90 text-secondary-foreground"
                    size="lg"
                  >
                    <Play className="mr-2 h-4 w-4" />
                    {isRunning ? "Running..." : "Run Once"}
                  </Button>

                  <Button
                    onClick={handleAutoRepair}
                    disabled={isRunning || isRepairing}
                    className="w-full bg-primary hover:bg-primary/90 text-primary-foreground"
                    size="lg"
                  >
                    <Wrench className="mr-2 h-4 w-4" />
                    {isRepairing ? "Repairing..." : "Auto Repair"}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Status Card */}
            {repairResult && (
              <Card className="bg-card">
                <CardHeader className="relative overflow-hidden">
                  <div className="absolute inset-0 opacity-70 pointer-events-none bg-gradient-to-br from-primary/10 via-emerald-500/5 to-transparent animate-[pulse_6s_ease-in-out_infinite]" />
                  <CardTitle className="relative flex items-center gap-2">
                    {repairResult.success ? (
                      <CheckCircle2 className="h-5 w-5 text-success" />
                    ) : (
                      <XCircle className="h-5 w-5 text-destructive" />
                    )}
                    Repair Status
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Result:</span>
                    {repairResult.success ? (
                      <Badge className="bg-success text-success-foreground">Success</Badge>
                    ) : (
                      <Badge variant="destructive">Failed</Badge>
                    )}
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Iterations:</span>
                    <span className="text-sm font-medium">{repairResult.iterations.length}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Total Time:</span>
                    <span className="text-sm font-medium">{repairResult.totalTime}ms</span>
                  </div>
                  {repairResult.telemetry && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Avg Iteration:</span>
                      <span className="text-sm font-medium">
                        {repairResult.telemetry.avgIterationMs?.toFixed(1)}ms
                      </span>
                    </div>
                  )}
                  <div className="pt-2 text-sm text-foreground border-t border-border">
                    {repairResult.summary}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>

        {/* Results Section */}
        {repairResult && (
          <Card className="bg-card">
            <CardHeader>
              <CardTitle>Repair Results</CardTitle>
              <CardDescription>
                Detailed breakdown of each repair iteration and code comparison
              </CardDescription>
            </CardHeader>
            <CardContent>
              {hasResult && (
                <div className="flex flex-wrap gap-2 justify-end pb-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleShareSession}
                    className="gap-2"
                  >
                    <Share2 className="h-4 w-4" />
                    Share Session
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleExportReport}
                    className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
                  >
                    <Download className="h-4 w-4" />
                    Export Report
                  </Button>
                </div>
              )}
              <Tabs defaultValue="iterations" className="w-full">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="iterations">Iterations</TabsTrigger>
                  <TabsTrigger value="comparison">Code Comparison</TabsTrigger>
                </TabsList>

                <TabsContent value="iterations" className="mt-6 space-y-4">
                  {repairResult.iterations.map((iteration, idx) => (
                    <IterationView key={idx} iteration={iteration} />
                  ))}
                </TabsContent>

                <TabsContent value="comparison" className="mt-6">
                  <ComparisonView
                    originalCode={repairResult.originalCode}
                    finalCode={repairResult.finalCode}
                    language={LANGUAGE_CONFIGS[language].monacoLanguage}
                    onApplyFix={(fixedCode) => setCode(fixedCode)}
                  />
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        )}

        {/* Info Footer */}
        <Card className="bg-card/50 border-primary/20 relative overflow-hidden">
          <div className="absolute inset-0 opacity-40 pointer-events-none bg-gradient-to-r from-primary/20 via-emerald-500/10 to-transparent" />
          <CardContent className="pt-6">
            <div className="text-sm text-muted-foreground space-y-2">
              <p className="font-semibold text-foreground flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                How it works:
              </p>
              <ol className="list-decimal list-inside space-y-1 ml-2">
                <li>Execute your code in a sandboxed environment</li>
                <li>Capture and analyze any errors or exceptions</li>
                <li>Apply rule-based patches to fix common issues</li>
                <li>Re-run the corrected code automatically</li>
                <li>Repeat until fixed or max iterations reached</li>
              </ol>
              <p className="pt-2 text-xs">
                <strong>Note:</strong> This is a browser-based simulation. For full Python execution with actual runtime behavior, 
                connect to a Python backend service.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Index;
