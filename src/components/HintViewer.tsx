/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { HelpCircle, ChevronRight, Eye, AlertCircle, CheckCircle, Award } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { formatMathSymbols, bionify } from '../utils/mathFormatter';
import { UserSettings } from '../types';

interface HintViewerProps {
  problemDescription: string;
  topicName: string;
  hints: string[];
  fullSolution: string;
  settings?: UserSettings;
}

export default function HintViewer({
  problemDescription,
  topicName,
  hints,
  fullSolution,
  settings
}: HintViewerProps) {
  // We starts with showing Hint 1 (index 0) unlocked.
  // Hint request count increments when requesting another hint.
  const [unlockedCount, setUnlockedCount] = useState(1);
  const [showFullSolution, setShowFullSolution] = useState(false);

  const requestNextHint = () => {
    if (unlockedCount < 4) {
      setUnlockedCount((prev) => prev + 1);
    } else {
      // Unlocking 5th time (more than 4 times) reveals the solution key
      setUnlockedCount(5);
      setShowFullSolution(true);
    }
  };

  const handleRevealSolutionDirectly = () => {
    const confirmReveal = window.confirm(
      "Unveiling the full solution instantly skips the progressive learning process! Are you sure you want to view it now?"
    );
    if (confirmReveal) {
      setShowFullSolution(true);
      setUnlockedCount(5);
    }
  };

  const renderText = (rawText: string) => {
    const mathFormatted = formatMathSymbols(rawText);
    if (settings?.bionicReading) {
      return bionify(mathFormatted);
    }
    return mathFormatted;
  };

  const getDescriptionSizeClass = () => {
    if (settings?.textSize === 'large') return 'text-lg md:text-xl font-medium leading-relaxed';
    if (settings?.textSize === 'huge') return 'text-xl md:text-2xl font-semibold leading-loose';
    return 'text-base font-medium font-sans leading-relaxed';
  };

  const getHintTextSizeClass = () => {
    if (settings?.textSize === 'large') return 'text-base md:text-lg font-semibold leading-relaxed';
    if (settings?.textSize === 'huge') return 'text-lg md:text-xl font-bold leading-loose';
    return 'text-sm mb-1';
  };

  const getBodyTextSizeClass = () => {
    if (settings?.textSize === 'large') return 'text-base md:text-lg font-medium leading-relaxed';
    if (settings?.textSize === 'huge') return 'text-lg md:text-xl font-semibold leading-loose';
    return 'text-xs md:text-sm';
  };

  return (
    <div id="hint-viewer-container" className="space-y-6">
      {/* Transcribed Question Banner */}
      <div className="bg-indigo-950/90 text-indigo-50 rounded-2xl p-6 md:p-8 shadow-xl border border-indigo-900/30 relative overflow-hidden backdrop-blur-md">
        <div className="absolute right-0 top-0 w-64 h-64 bg-purple-500/10 rounded-full blur-2xl transform translate-x-20 -translate-y-20 pointer-events-none" />
        
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <span className="px-3 py-1 bg-purple-500/20 text-purple-200 font-semibold text-xs rounded-full uppercase tracking-wider border border-purple-500/30">
            Topic: {topicName}
          </span>
          <span className="text-xs text-indigo-300 font-mono">
            Progressive Guidance Active
          </span>
        </div>

        <h3 className="text-xs font-semibold uppercase tracking-wider text-indigo-300 mb-2">Analyzing Problem Description:</h3>
        <p className={`whitespace-pre-wrap text-white ${getDescriptionSizeClass()}`}>
          {renderText(problemDescription)}
        </p>
      </div>

      {/* Progress Circles Timeline */}
      <div className="flex items-center justify-between bg-white/60 border border-white/40 shadow-sm rounded-2xl p-4 backdrop-blur-md">
        {[1, 2, 3, 4].map((step) => {
          const isUnlocked = unlockedCount >= step;
          const isActive = unlockedCount === step && !showFullSolution;
          return (
            <div key={step} className="flex-1 flex flex-col items-center relative">
              <div className="flex items-center w-full">
                {/* Connector line */}
                {step > 1 && (
                  <div
                    className={`h-1 w-full absolute left-[-50%] top-5 transform -translate-y-1/2 -z-0 transition-colors duration-300 ${
                      unlockedCount >= step ? 'bg-purple-500' : 'bg-slate-200/80'
                    }`}
                  />
                )}
                
                {/* Circle step indicator */}
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm z-10 transition-all duration-300 ${
                    isActive
                      ? 'bg-purple-600 text-white ring-4 ring-purple-100 scale-110 shadow-sm'
                      : isUnlocked
                      ? 'bg-purple-500 text-white'
                      : 'bg-white text-slate-400 border border-slate-200'
                  }`}
                >
                  {isUnlocked ? <CheckCircle className="w-5 h-5" /> : step}
                </div>
              </div>
              <span className="text-[11px] font-bold mt-2 font-mono text-purple-900/80">
                Hint {step}
              </span>
            </div>
          );
        })}

        <div className="flex-1 flex flex-col items-center relative">
          <div className="flex items-center w-full">
            <div
              className={`h-1 w-full absolute left-[-50%] top-5 transform -translate-y-1/2 -z-0 transition-all duration-300 ${
                showFullSolution ? 'bg-purple-500' : 'bg-slate-200/80'
              }`}
            />
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm z-10 transition-all duration-300 ${
                showFullSolution
                  ? 'bg-emerald-500 text-white ring-4 ring-emerald-100 scale-110 shadow-sm'
                  : 'bg-white text-slate-400 border border-slate-200'
              }`}
            >
              <Award className="w-5 h-5" />
            </div>
          </div>
          <span className="text-[11px] font-bold mt-2 font-mono text-purple-900/80">
            Solution
          </span>
        </div>
      </div>

      {/* Hints Cards Stream */}
      <div id="hints-stream-list" className="space-y-4">
        {hints.slice(0, unlockedCount).map((hintText, index) => (
          <div
            key={index}
            className="bg-white/80 backdrop-blur-md border-l-4 border-l-purple-500 rounded-r-2xl border-y border-r border-white/45 shadow-xl shadow-purple-950/5 p-5 md:p-6 transition-all duration-300 transform translate-y-0"
          >
            <div className="flex items-start gap-4">
              <div className="p-2 bg-purple-100 rounded-lg text-purple-700 mt-1 shrink-0">
                <HelpCircle className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-purple-950 uppercase tracking-wider mb-1 font-mono">
                  Hint #{index + 1}: {index === 0 ? 'Core Principle' : index === 1 ? 'First Action' : index === 2 ? 'Intermediate Checkpoint' : 'Guiding Setup'}
                </h4>
                <p className={`text-slate-700 font-sans font-medium ${getHintTextSizeClass()}`}>
                  {renderText(hintText)}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Interactive Controls Bar */}
      <div id="hint-action-controls" className="flex flex-wrap items-center gap-3">
        {unlockedCount < 4 ? (
          <button
            onClick={requestNextHint}
            id="unveil-hint-btn"
            className="flex-1 py-3 px-5 bg-purple-600 hover:bg-purple-700 active:scale-[0.98] text-white rounded-xl font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2"
          >
            <span>Ask for Hint #{unlockedCount + 1}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        ) : !showFullSolution ? (
          <button
            onClick={requestNextHint}
            id="request-final-solution-btn"
            className="flex-1 py-3 px-5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2 animate-pulse"
          >
            <AlertCircle className="w-5 h-5" />
            <span>Unveil Full Master Solution (Requests Exceeded)</span>
          </button>
        ) : null}

        {!showFullSolution && (
          <button
            onClick={handleRevealSolutionDirectly}
            id="reveal-solution-instantly-btn"
            className="py-3 px-5 border border-slate-200/80 text-purple-950 hover:bg-purple-50/50 bg-white/70 backdrop-blur-md rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2"
          >
            <Eye className="w-4 h-4 text-purple-700" />
            <span>Reveal Solution Directly</span>
          </button>
        )}
      </div>

      {/* Full Solution Block (Unlocked via progressive flow or direct selection) */}
      {showFullSolution && (
        <div
          id="full-solution-accordion"
          className="bg-emerald-50/50 border-2 border-emerald-500/20 rounded-2xl p-6 md:p-8 shadow-sm space-y-4"
        >
          <div className="flex items-center gap-3 border-b border-emerald-500/10 pb-4">
            <div className="p-2.5 bg-emerald-500 text-white rounded-xl shadow-sm">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-lg font-bold text-slate-800">Master Teacher Solution Key</h4>
              <p className="text-xs text-slate-500 font-mono">Full Step-by-Step Mathematical Explanation Unlocked</p>
            </div>
          </div>
          
          <div className={`text-slate-700 space-y-4 prose max-w-none ${getBodyTextSizeClass()}`}>
            {settings?.bionicReading ? (
              <div className="whitespace-pre-wrap leading-relaxed">{renderText(fullSolution)}</div>
            ) : (
              <ReactMarkdown>{formatMathSymbols(fullSolution)}</ReactMarkdown>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
