/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { CheckAttemptResult } from '../types';
import { Edit3, CheckCircle2, RotateCcw, AlertTriangle, Lightbulb, Image } from 'lucide-react';

interface AttemptSubmitterProps {
  problemDescription: string;
  fullSolution: string;
  onCheckSuccess: () => void;
}

export default function AttemptSubmitter({
  problemDescription,
  fullSolution,
  onCheckSuccess
}: AttemptSubmitterProps) {
  const [userAttempt, setUserAttempt] = useState('');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [checkResult, setCheckResult] = useState<CheckAttemptResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        alert('Please select an image file representation of your notebook work.');
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          setImagePreview(event.target.result as string);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleEvaluate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userAttempt.trim() && !imagePreview) {
      alert('Please write out your attempt or attach an image containing your steps.');
      return;
    }

    setIsLoading(true);
    setCheckResult(null);

    try {
      const response = await fetch('/api/homework/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          problemDescription,
          fullSolution,
          userAttempt,
          image: imagePreview
        })
      });

      if (!response.ok) {
        throw new Error('Evaluation request failed');
      }

      const result: CheckAttemptResult = await response.json();
      setCheckResult(result);

      if (result.isCorrect) {
        onCheckSuccess(); // Triggers high level success state or unlocks full solution
      }
    } catch (err: any) {
      console.error(err);
      alert(err.message || 'Error grading assignment. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const resetCheckedAttempt = () => {
    setUserAttempt('');
    setImagePreview(null);
    setCheckResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div id="attempt-submitter-container" className="bg-white/80 backdrop-blur-md rounded-2xl border border-white/40 shadow-xl shadow-purple-950/5 p-6 md:p-8 transition-all hover:bg-white/90 hover:shadow-2xl">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
          <Edit3 className="w-6 h-6 border-emerald-50 rounded" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-purple-950 tracking-tight">Grade your own solution attempt</h2>
          <p className="text-sm text-purple-900/75">Submit your work (as text or a snapped notebook photo) to let Gemini evaluate your arithmetic path.</p>
        </div>
      </div>

      {!checkResult ? (
        <form onSubmit={handleEvaluate} className="space-y-4">
          <div>
            <label htmlFor="user-attempt-text" className="block text-sm font-semibold text-purple-900 mb-2">
              Write out your calculations or final answer
            </label>
            <textarea
              id="user-attempt-text"
              rows={3}
              value={userAttempt}
              onChange={(e) => setUserAttempt(e.target.value)}
              placeholder="e.g., I set up 3x² - 12x + 9 = 0. Divided by 3 to get x² - 4x + 3 = 0. Factorization gave (x-3)(x-1) = 0. Therefore x = 3 and x = 1."
              className="w-full rounded-xl border border-slate-200 p-4 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 bg-white/50 transition-all font-mono"
              disabled={isLoading}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 py-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                id="upload-notebook-attachment-btn"
                onClick={() => fileInputRef.current?.click()}
                className="py-2.5 px-4 rounded-xl border border-slate-200 text-sm text-slate-600 hover:bg-slate-50 bg-white/80 transition-all flex items-center gap-2 font-semibold"
                disabled={isLoading}
              >
                <Image className="w-4 h-4 text-purple-500" />
                <span>{imagePreview ? 'Change Notebook Photo' : 'Attach Solution Photo'}</span>
              </button>
              
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept="image/*"
                className="hidden"
                id="attempt-image-file-input"
              />

              {imagePreview && (
                <span className="text-xs text-emerald-600 font-mono flex items-center gap-1 bg-emerald-50 px-2.5 py-1 rounded-full font-semibold border border-emerald-100">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Checked Attachment
                </span>
              )}
            </div>

            <button
              type="submit"
              id="grade-attempt-btn"
              disabled={isLoading || (!userAttempt?.trim() && !imagePreview)}
              className={`py-3 px-6 rounded-xl font-semibold text-sm shadow-sm transition-all flex items-center justify-center gap-2 ${
                isLoading
                  ? 'bg-emerald-400 text-white cursor-not-allowed shadow-none'
                  : 'bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white'
              }`}
            >
              {isLoading ? (
                <>
                  <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  <span>Grading calculations...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Evaluate My Answer</span>
                </>
              )}
            </button>
          </div>

          {imagePreview && (
            <div id="attempt-photo-preview-wrap" className="border border-slate-100 rounded-xl bg-slate-50/50 p-3 max-w-xs relative">
              <img src={imagePreview} alt="User solution photo attempt" className="rounded-lg max-h-[140px] w-full object-contain bg-white border" />
              <button
                type="button"
                onClick={() => setImagePreview(null)}
                className="absolute top-2 right-2 bg-rose-500 text-white rounded-full p-1 shadow-md hover:bg-rose-600 transition-colors"
                disabled={isLoading}
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            </div>
          )}
        </form>
      ) : (
        /* Evaluation Results Card Feedback */
        <div id="check-feedback-result-panel" className="space-y-4">
          <div
            className={`rounded-2xl p-6 md:p-8 animate-fade-in border flex flex-col md:flex-row items-start gap-5 ${
              checkResult.isCorrect
                ? 'bg-emerald-50 border-emerald-500/20 text-emerald-900'
                : 'bg-amber-50/90 border-amber-500/20 text-slate-800'
            }`}
          >
            <div
              className={`p-3 rounded-2xl shadow-sm rounded-full shrink-0 ${
                checkResult.isCorrect ? 'bg-emerald-500 text-white' : 'bg-amber-500 text-white'
              }`}
            >
              {checkResult.isCorrect ? (
                <CheckCircle2 className="w-8 h-8" />
              ) : (
                <AlertTriangle className="w-8 h-8" />
              )}
            </div>

            <div className="space-y-2 flex-grow">
              <h3 className="text-xl font-extrabold tracking-tight">
                {checkResult.isCorrect ? 'Stellar! Fully Correct' : 'Great Effort! Helpful Audits Found'}
              </h3>
              
              <div className="text-sm font-sans leading-relaxed whitespace-pre-wrap font-medium">
                {checkResult.feedback}
              </div>

              {checkResult.isCorrect ? (
                <div className="pt-3 flex items-center gap-2 text-xs text-emerald-700 font-bold font-mono">
                  <Lightbulb className="w-4 h-4" /> Full expert solution unlocked below for comparison!
                </div>
              ) : (
                <div className="pt-3 text-xs text-amber-700 font-bold font-mono">
                  💡 Don't give up! Correct your steps and press evaluate again.
                </div>
              )}
            </div>
          </div>

          <div className="flex gap-3 justify-end">
            <button
              onClick={resetCheckedAttempt}
              id="try-different-attempt-btn"
              className="py-2.5 px-5 border border-slate-200 text-slate-600 bg-white hover:bg-slate-50 font-semibold text-sm rounded-xl transition-all flex items-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{checkResult.isCorrect ? 'Grade Another Attempt' : 'Re-calculate and Try Again'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
