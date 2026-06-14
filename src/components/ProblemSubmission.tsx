/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from 'react';
import { Upload, X, HelpCircle, FileText, Sparkles } from 'lucide-react';

interface ProblemSubmissionProps {
  onSubmit: (text: string, imageData: string | null) => void;
  isLoading: boolean;
}

export default function ProblemSubmission({ onSubmit, isLoading }: ProblemSubmissionProps) {
  const [text, setText] = useState('');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isDragActive, setIsDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const processFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      alert('Please upload an image file. We support PNG, JPEG, WEBP etc.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result) {
        setImagePreview(event.target.result as string);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setIsDragActive(true);
    } else if (e.type === 'dragleave') {
      setIsDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);

    const file = e.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const removeImage = () => {
    setImagePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() && !imagePreview) {
      alert('Please write down your question or upload an image first.');
      return;
    }
    onSubmit(text, imagePreview);
  };

  return (
    <div id="problem-submission-container" className="bg-white/80 backdrop-blur-md rounded-2xl border border-white/40 shadow-xl shadow-purple-950/5 p-6 md:p-8 transition-all hover:bg-white/90 hover:shadow-2xl">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-2 bg-purple-100 text-purple-700 rounded-lg">
          <HelpCircle className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-purple-950 tracking-tight">Ask your homework question</h2>
          <p className="text-sm text-purple-850/80">Provide details or snap a picture to trigger guiding progressive hints.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label htmlFor="problem-text-input" className="block text-sm font-semibold text-purple-900 mb-2 flex items-center gap-2">
            <FileText className="w-4 h-4 text-purple-500" />
            Type or paste your problem text (optional if uploading image)
          </label>
          <textarea
            id="problem-text-input"
            rows={4}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="e.g., Solve for x in the quadratic equation: 3x² - 12x + 9 = 0. Or summarize the conservation of momentum equation..."
            className="w-full rounded-xl border border-slate-200/60 p-4 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 bg-white/50 transition-all"
            disabled={isLoading}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div
            id="file-dropzone"
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`flex flex-col items-center justify-center border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all duration-200 min-h-[160px] ${
              isDragActive
                ? 'border-purple-500 bg-purple-50/40'
                : 'border-slate-200/80 hover:border-purple-400 hover:bg-purple-50/20'
            } ${isLoading ? 'opacity-60 cursor-not-allowed pointer-events-none' : ''}`}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="image/*"
              className="hidden"
              disabled={isLoading}
              id="file-select-input"
            />
            
            <div className="p-3 bg-white/60 rounded-full mb-3 text-purple-400 group-hover:text-purple-600 group-hover:bg-purple-100 transition-colors">
              <Upload className="w-6 h-6" />
            </div>
            
            <p className="text-sm font-semibold text-purple-900">Upload Image of Homework</p>
            <p className="text-xs text-purple-700/60 mt-1 max-w-[200px] mx-auto">
              Drag & drop photos here, or click to browse files
            </p>
          </div>

          <div id="file-preview-panel" className="border border-slate-100 rounded-xl bg-white/30 p-4 flex flex-col justify-center items-center min-h-[160px]">
            {imagePreview ? (
              <div className="relative w-full h-full flex flex-col items-center justify-center">
                <img
                  src={imagePreview}
                  alt="Homework Upload Thumbnail Preview"
                  className="max-h-[120px] rounded-lg object-contain bg-white border border-slate-100 shadow-sm"
                />
                <button
                  type="button"
                  onClick={removeImage}
                  id="remove-uploaded-image-btn"
                  className="absolute -top-2 -right-2 p-1.5 bg-rose-500 text-white rounded-full hover:bg-rose-600 shadow-md transition-colors"
                  aria-label="Remove uploaded image"
                  disabled={isLoading}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
                <span className="text-xs text-purple-800 mt-2 font-mono font-medium">Attachment Loaded</span>
              </div>
            ) : (
              <div className="text-center text-purple-900/60 p-4">
                <p className="text-sm italic">No workspace attachment snapped.</p>
                <p className="text-xs mt-1">Upload a photo to let the tutor inspect equations, charts, and diagrams directly!</p>
              </div>
            )}
          </div>
        </div>

        <button
          type="submit"
          id="submit-homework-problem-btn"
          disabled={isLoading || (!text.trim() && !imagePreview)}
          className={`w-full py-4 px-6 rounded-xl font-semibold text-sm shadow-md transition-all flex items-center justify-center gap-2 ${
            isLoading
              ? 'bg-purple-400 text-white cursor-not-allowed shadow-none'
              : 'bg-purple-600 hover:bg-purple-700 active:scale-[0.98] text-white shadow-purple-600/10 hover:shadow-purple-600/20'
          }`}
        >
          {isLoading ? (
            <div className="flex items-center gap-3">
              <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              <span>Analyzing homework prompt with Gemini...</span>
            </div>
          ) : (
            <>
              <Sparkles className="w-5 h-5" />
              <span>Get Guiding Hints & Customizable Lessons</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
}
