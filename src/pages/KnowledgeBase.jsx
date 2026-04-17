import React from 'react';
import { KnowledgeLibrary } from '../components/KnowledgeLibrary';

export default function KnowledgeBasePage() {
  return (
    <div className="min-h-screen bg-slate-950 p-6">
      <style>{`
        .quill-dark .ql-toolbar {
          background: rgb(15 23 42);
          border-color: rgb(51 65 85);
        }
        .quill-dark .ql-container {
          background: rgb(15 23 42);
          border-color: rgb(51 65 85);
          color: white;
        }
        .quill-dark .ql-editor.ql-blank::before {
          color: rgb(148 163 184);
        }
        .quill-dark .ql-stroke {
          stroke: rgb(148 163 184);
        }
        .quill-dark .ql-fill {
          fill: rgb(148 163 184);
        }
        .quill-dark .ql-picker-label {
          color: rgb(148 163 184);
        }
        .ql-editor {
          min-height: 250px;
        }
        .ql-editor h1, .ql-editor h2, .ql-editor h3 {
          color: white;
          font-weight: 600;
          margin-top: 1rem;
          margin-bottom: 0.5rem;
        }
        .ql-editor p {
          margin-bottom: 0.75rem;
        }
        .ql-editor ul, .ql-editor ol {
          padding-left: 1.5rem;
        }
      `}</style>
      <div className="max-w-7xl mx-auto">
        <KnowledgeLibrary />
      </div>
    </div>
  );
}