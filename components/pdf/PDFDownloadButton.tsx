"use client";

import React, { useEffect } from "react";
import { usePDF, type DocumentProps } from "@react-pdf/renderer";
import { Download, Loader2 } from "lucide-react";

interface PDFDownloadButtonProps {
  document: React.ReactElement<any>;
  fileName: string;
  label: string;
  loadingLabel?: string;
  className?: string;
}

/**
 * Download button for client-side PDF documents.
 * Shows a spinner while the PDF is generated in the browser.
 */
export function PDFDownloadButton({
  document,
  fileName,
  label,
  loadingLabel = "Compiling PDF...",
  className,
}: PDFDownloadButtonProps) {
  const [instance, updateInstance] = usePDF({
    document: document as React.ReactElement<DocumentProps>,
  });

  useEffect(() => {
    updateInstance(document as React.ReactElement<DocumentProps>);
  }, [document, updateInstance]);

  const loading = instance.loading || !instance.url;

  return (
    <a
      href={instance.url || undefined}
      download={fileName}
      aria-disabled={loading}
      onClick={(e) => {
        if (loading) e.preventDefault();
      }}
      className={className}
    >
      {loading ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin" /> {loadingLabel}
        </>
      ) : (
        <>
          <Download className="w-4 h-4" /> {label}
        </>
      )}
    </a>
  );
}
