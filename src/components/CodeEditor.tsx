import Editor, { loader } from "@monaco-editor/react";
import { useEffect } from "react";

// Configure Monaco Editor to use CDN for workers (prevents 404 errors)
if (typeof window !== "undefined") {
  loader.config({
    paths: {
      vs: "https://cdn.jsdelivr.net/npm/monaco-editor@0.45.0/min/vs",
    },
  });
}

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  readOnly?: boolean;
  height?: string;
  language?: string;
}

export const CodeEditor = ({ value, onChange, readOnly = false, height = "400px", language = "python" }: CodeEditorProps) => {
  return (
    <div className="border border-border rounded-lg overflow-hidden">
      <Editor
        height={height}
        language={language}
        value={value}
        onChange={(value) => onChange(value || "")}
        theme="vs-dark"
        loading={<div className="p-4 text-muted-foreground">Loading editor...</div>}
        options={{
          readOnly,
          minimap: { enabled: false },
          fontSize: 14,
          lineNumbers: "on",
          scrollBeyondLastLine: false,
          automaticLayout: true,
          tabSize: 4,
          wordWrap: "on",
        }}
      />
    </div>
  );
};
