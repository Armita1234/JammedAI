/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { HomeworkLesson, VideoScene, UserSettings } from '../types';
import { playTTS, stopTTS, preloadLessonVideoAudio } from '../utils/audio';
import { formatMathSymbols, bionify } from '../utils/mathFormatter';
import {
  FileText,
  Video,
  Play,
  Pause,
  Volume2,
  VolumeX,
  SkipForward,
  SkipBack,
  Monitor,
  CheckCircle,
  HelpCircle,
  Code,
  BookOpen,
  Compass
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';

interface LessonViewerProps {
  lesson: HomeworkLesson;
  topicName: string;
  settings?: UserSettings;
}

export default function LessonViewer({ lesson, topicName, settings }: LessonViewerProps) {
  const [activeTab, setActiveTab] = useState<'written' | 'video'>('written');

  // Video state management
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentSceneIndex, setCurrentSceneIndex] = useState(0);
  const [isAudioLoading, setIsAudioLoading] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [voiceVolume, setVoiceVolume] = useState(1);

  // Audio state tracking
  const [isSpeaking, setIsSpeaking] = useState(false);
  const autoNextTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Background automated preloader state to eliminate playback pauses
  const [preloadProgress, setPreloadProgress] = useState(0);
  const [isPreloading, setIsPreloading] = useState(false);

  const activeScene = lesson.video[currentSceneIndex] || null;

  const renderText = (rawText: string) => {
    const mathFormatted = formatMathSymbols(rawText);
    if (settings?.bionicReading) {
      return bionify(mathFormatted);
    }
    return mathFormatted;
  };

  // Cleanup audio upon changing tab or unmount
  useEffect(() => {
    return () => {
      stopTTS();
      clearAutoTimer();
    };
  }, [activeTab]);

  // Prefetch narrative cartoon audio files as soon as rendering voice changes or lessons load
  useEffect(() => {
    let isMounted = true;
    setIsPreloading(true);
    setPreloadProgress(0);

    const voiceToPreload = settings?.voice || 'Cody';
    preloadLessonVideoAudio(lesson.video, voiceToPreload, (progress) => {
      if (isMounted) {
        setPreloadProgress(progress);
        if (progress >= 100) {
          setIsPreloading(false);
        }
      }
    });

    return () => {
      isMounted = false;
    };
  }, [lesson.video, settings?.voice]);

  // Synchronous play trigger when index changes or Play btn is clicked
  useEffect(() => {
    if (isPlaying && activeTab === 'video' && activeScene && !isPreloading) {
      triggerSceneNarration(activeScene);
    } else {
      stopTTS();
      clearAutoTimer();
    }
  }, [currentSceneIndex, isPlaying, activeTab, isPreloading]);

  const clearAutoTimer = () => {
    if (autoNextTimerRef.current) {
      clearTimeout(autoNextTimerRef.current);
      autoNextTimerRef.current = null;
    }
  };

  const triggerSceneNarration = (scene: VideoScene) => {
    stopTTS();
    clearAutoTimer();
    
    const playSpeed = settings?.speed || 1.0;
    const playVoice = settings?.voice || 'Zephyr';

    if (isMuted) {
      // Simulate silent scene progression based on scene duration
      setIsSpeaking(false);
      autoNextTimerRef.current = setTimeout(() => {
        handleNextScene();
      }, (scene.duration * 1000) / playSpeed);
      return;
    }

    setIsAudioLoading(true);
    playTTS(
      scene.spokenText,
      playVoice,
      playSpeed,
      () => {
        // On start
        setIsAudioLoading(false);
        setIsSpeaking(true);
      },
      () => {
        // On complete
        setIsSpeaking(false);
        // Automatically progress to next slide after a brief 1-second educational breath
        autoNextTimerRef.current = setTimeout(() => {
          handleNextScene();
        }, 1100 / playSpeed);
      },
      (err) => {
        console.error('Audio playback handler caught error:', err);
        setIsAudioLoading(false);
        setIsSpeaking(false);
        
        // Error fallback: simulate timed progression
        autoNextTimerRef.current = setTimeout(() => {
          handleNextScene();
        }, Math.max(5000, (scene.duration * 1000) / playSpeed));
      }
    );
  };

  const togglePlayState = () => {
    if (isPlaying) {
      setIsPlaying(false);
      stopTTS();
      clearAutoTimer();
      setIsSpeaking(false);
    } else {
      setIsPlaying(true);
    }
  };

  const handleNextScene = () => {
    if (currentSceneIndex < lesson.video.length - 1) {
      setCurrentSceneIndex((prev) => prev + 1);
    } else {
      // Video lesson has finished! Reset play state
      setIsPlaying(false);
      stopTTS();
      clearAutoTimer();
      setIsSpeaking(false);
      setCurrentSceneIndex(0);
      alert("Lesson Complete! You've successfully finished this multimedia video tutorial.");
    }
  };

  const handlePrevScene = () => {
    if (currentSceneIndex > 0) {
      setCurrentSceneIndex((prev) => prev - 1);
    }
  };

  const handleSelectSceneDirectly = (index: number) => {
    setCurrentSceneIndex(index);
  };

  const toggleMute = () => {
    const nextMuteState = !isMuted;
    setIsMuted(nextMuteState);
    stopTTS();
    setIsSpeaking(false);
    clearAutoTimer();

    // Trigger state rerun
    if (isPlaying && activeScene) {
      setTimeout(() => {
        if (isPlaying) {
          triggerSceneNarration(activeScene);
        }
      }, 100);
    }
  };

  // Subtitle highlighting helper
  const renderHighlightedSubtitles = (text: string) => {
    // DO NOT HIGHLIGHT the text. Do not have flashing words in the video.
    return renderText(text);
  };

  // Visual slide card based on type
  const renderSceneVibe = (type: string, content: string) => {
    switch (type) {
      case 'intro':
        return (
          <div className="flex flex-col items-center justify-center h-full p-8 text-center bg-radial from-slate-800 to-slate-950 text-white rounded-xl relative overflow-hidden">
            <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px] pointer-events-none" />
            <div className="p-4 bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 rounded-2xl mb-4 animate-bounce shrink-0">
              <Compass className="w-12 h-12" />
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-indigo-300 via-purple-300 to-pink-300 uppercase">
              {topicName}
            </h1>
            <p className="text-sm font-semibold uppercase tracking-wider text-slate-400 mt-2 font-mono">
              Course Introduction • Visual Core Lesson
            </p>
            <div className="mt-8 border border-white/10 px-4 py-2 rounded-full bg-white/5 text-xs font-mono text-slate-300 select-none">
              Slide Sequence Mode Enabled • Press Play
            </div>
          </div>
        );

      case 'concept':
        return (
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-center h-full p-6 text-white bg-slate-900 rounded-xl relative overflow-hidden">
            <div className="md:col-span-3 space-y-4">
              <div className="flex items-center gap-2">
                <span className="p-1.5 bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 rounded">
                  <BookOpen className="w-4 h-4" />
                </span>
                <span className="text-xs uppercase font-mono tracking-widest text-indigo-400">Core Concepts</span>
              </div>
              <h2 className="text-2xl font-bold tracking-tight">Understanding the Rule</h2>
              <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl select-all font-mono text-sm leading-relaxed text-indigo-300 border-l-4 border-indigo-500 shadow-inner">
                {renderText(content)}
              </div>
            </div>
            
            <div className="md:col-span-2 hidden md:flex flex-col items-center justify-center p-6 bg-slate-950/50 border border-slate-800 rounded-2xl h-full shadow-lg relative">
              <div className="text-center space-y-2">
                <span className="text-xs font-semibold text-indigo-300 block uppercase tracking-wide">Key Rule</span>
                <div className="px-5 py-4 bg-slate-900 border border-slate-800 rounded-xl font-mono text-lg font-bold text-amber-300 shadow">
                  ★ Formula Highlighted
                </div>
                <p className="text-[11px] text-slate-500 italic">Visual blackboard helper</p>
              </div>
            </div>
          </div>
        );

      case 'execution':
        return (
          <div className="flex flex-col h-full justify-between p-6 bg-slate-900 text-white rounded-xl border border-slate-800">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="p-1.5 bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded">
                  <Code className="w-4 h-4" />
                </span>
                <span className="text-xs uppercase font-mono tracking-wider text-amber-300">Working execution steps</span>
              </div>
              <h2 className="text-xl font-bold tracking-tight">Step-By-Step Solution Path</h2>
            </div>

            <div className="flex-grow my-4 bg-slate-950 border border-slate-800 rounded-xl p-4 font-mono text-xs md:text-sm text-slate-300 leading-normal overflow-auto max-h-[160px] shadow-inner whitespace-pre-wrap">
              {renderText(content)}
            </div>

            <div className="text-[11px] text-slate-500 text-right">
              Calculation visualizer • Interactive video step
            </div>
          </div>
        );

      case 'summary':
      default:
        return (
          <div className="flex flex-col items-center justify-center h-full p-6 text-center bg-indigo-950 text-white rounded-xl border border-indigo-900">
            <div className="p-3 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-full mb-3 shrink-0 animate-pulse">
              <CheckCircle className="w-8 h-8" />
            </div>
            <h2 className="text-2xl font-bold tracking-tight">Lesson Summary Checklist</h2>
            
            <div className="mt-4 p-4 bg-indigo-950/50 border border-indigo-900 rounded-xl font-mono text-xs text-slate-200 max-w-md text-left leading-relaxed">
              {renderText(content)}
            </div>
          </div>
        );
    }
  };

  return (
    <div id="lesson-viewer-panel" className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 md:p-8 transition-all hover:shadow-md">
      {/* Header and Menu Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5 mb-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">
            Comprehensive Topic Lesson
          </h2>
          <p className="text-sm text-slate-500">
            A real-time comprehensive tutorial explaining: <strong className="text-indigo-600 font-semibold">{topicName}</strong>
          </p>
        </div>

        <div className="flex items-center bg-slate-100 p-1 rounded-xl">
          <button
            onClick={() => setActiveTab('written')}
            id="view-written-lesson-tab"
            className={`px-4 py-2 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all flex items-center gap-2 ${
              activeTab === 'written'
                ? 'bg-white text-indigo-600 shadow-sm'
                : 'text-slate-600 hover:text-slate-800'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Written Lesson</span>
          </button>
          
          <button
            onClick={() => setActiveTab('video')}
            id="view-video-lesson-tab"
            className={`px-4 py-2 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all flex items-center gap-2 ${
              activeTab === 'video'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-indigo-600'
            }`}
          >
            <Video className="w-4 h-4" />
            <span>Multimedia Video lesson</span>
          </button>
        </div>
      </div>

      {/* RENDER ACTIVE TAB */}
      {activeTab === 'written' ? (
        <div 
          id="written-lesson-content" 
          className={`prose max-w-none text-slate-700 leading-relaxed space-y-4 ${
            settings?.textSize === 'large' 
              ? 'text-base md:text-lg' 
              : settings?.textSize === 'huge' 
              ? 'text-lg md:text-xl font-medium' 
              : 'text-sm md:text-base'
          }`}
        >
          {settings?.bionicReading ? (
            <div className="whitespace-pre-wrap leading-relaxed">
              {bionify(formatMathSymbols(lesson.written))}
            </div>
          ) : (
            <ReactMarkdown>{formatMathSymbols(lesson.written)}</ReactMarkdown>
          )}
        </div>
      ) : (
        /* MULTIMEDIA VIDEO PLAYER STAGE */
        <div id="multimedia-video-player-root" className="space-y-6">
          {/* Main Visual Board Frame representing Laptop Output */}
          <div className="relative aspect-video max-h-[380px] w-full min-h-[320px] bg-slate-950 rounded-2xl border-4 border-slate-800 shadow-2xl flex flex-col justify-between overflow-hidden group">
            {/* Upper Info Grid Bar */}
            <div className="bg-slate-900/90 border-b border-white/5 px-4 py-2.5 flex items-center justify-between text-xs text-white uppercase font-mono z-20">
              <span className="flex items-center gap-2 font-bold text-indigo-400">
                <Monitor className="w-4 h-4" /> Video lesson running
              </span>
              <span className="text-slate-400">
                Scene {currentSceneIndex + 1} of {lesson.video.length} • {activeScene?.title}
              </span>
            </div>

            {/* Inner Graphic Stage Canvas with zero-latency pre-rendering block */}
            <div className="flex-grow p-4 md:p-6 z-10 h-full max-h-[260px]">
              {isPreloading ? (
                <div className="flex flex-col items-center justify-center h-full p-6 text-center text-white bg-slate-900 rounded-xl relative overflow-hidden">
                  <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:16px_16px] pointer-events-none" />
                  <div className="relative w-14 h-14 mb-3 flex items-center justify-center shrink-0">
                    <div className="absolute inset-0 border-4 border-indigo-500/20 rounded-full" />
                    <div className="absolute inset-0 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                    <span className="text-xs font-mono font-extrabold text-indigo-300">{preloadProgress}%</span>
                  </div>
                  <h3 className="text-sm font-bold uppercase tracking-wider text-indigo-300 font-mono">
                    PRE-RENDERING {settings?.voice?.toUpperCase() || 'ALVIN'}'S VOICE...
                  </h3>
                  <p className="text-[11px] text-slate-400 leading-normal max-w-sm mt-1">
                    Pre-processing entire cartoon movie segments for a seamless, pause-free playback! 🍿✨
                  </p>
                </div>
              ) : (
                activeScene && renderSceneVibe(activeScene.visualType, activeScene.visualContent)
              )}
            </div>

            {/* Subtitles & Narrative caption bar */}
            <div className="bg-slate-950/95 border-t border-white/5 py-4 px-6 text-sm text-slate-200 z-20 min-h-[74px] flex items-center justify-center text-center relative font-sans leading-relaxed">
              <div className="max-w-2xl">
                {activeScene && renderHighlightedSubtitles(activeScene.spokenText)}
              </div>
            </div>

            {/* Realtime Audio Equalizer Graph overlay inside the caption bar */}
            {isSpeaking && (
              <div className="absolute right-4 bottom-14 flex items-end gap-0.5 h-6 opacity-80 pointer-events-none select-none">
                <span className="w-1 bg-amber-500 rounded animate-[bounce_1s_infinite_100ms]" style={{ height: '30%' }}></span>
                <span className="w-1 bg-amber-400 rounded animate-[bounce_0.8s_infinite_300ms]" style={{ height: '70%' }}></span>
                <span className="w-1 bg-amber-500 rounded animate-[bounce_1.2s_infinite_0s]" style={{ height: '50%' }}></span>
                <span className="w-1 bg-amber-300 rounded animate-[bounce_0.9s_infinite_500ms]" style={{ height: '90%' }}></span>
              </div>
            )}
          </div>

          {/* Interactive Player Controls Layout */}
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 p-4 border border-slate-100 bg-slate-50 rounded-2xl">
            <div className="flex items-center gap-2">
              <button
                onClick={handlePrevScene}
                id="prev-scene-btn"
                disabled={currentSceneIndex === 0}
                className="p-2.5 rounded-xl border border-slate-200 text-slate-600 bg-white hover:bg-slate-50 hover:text-slate-900 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                title="Previous Scene"
              >
                <SkipBack className="w-4 h-4" />
              </button>

              <button
                onClick={togglePlayState}
                id="play-pause-video-btn"
                disabled={isPreloading}
                className={`p-3.5 rounded-xl font-bold shadow-sm transition-all flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed ${
                  isPlaying
                    ? 'bg-indigo-100 border border-indigo-200 text-indigo-700 hover:bg-indigo-200'
                    : 'bg-indigo-600 text-white hover:bg-indigo-700 hover:shadow'
                }`}
                title={isPreloading ? 'Pre-rendering voice...' : isPlaying ? 'Pause Lesson' : 'Play Sound & Slide Sequence'}
              >
                {isAudioLoading ? (
                  <svg className="animate-spin h-5 w-5 text-indigo-600" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                ) : isPlaying ? (
                  <Pause className="w-5 h-5 fill-current" />
                ) : (
                  <Play className="w-5 h-5 fill-current" />
                )}
                <span>{isAudioLoading ? 'Loading audio...' : isPlaying ? 'Pause narration' : 'Play narration'}</span>
              </button>

              <button
                onClick={handleNextScene}
                id="next-scene-btn"
                disabled={currentSceneIndex === lesson.video.length - 1 && !isPlaying}
                className="p-2.5 rounded-xl border border-slate-200 text-slate-600 bg-white hover:bg-slate-50 hover:text-slate-900 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                title="Next Scene"
              >
                <SkipForward className="w-4 h-4" />
              </button>
            </div>

            {/* Current Scrub Timeline Progress Slider */}
            <div className="flex-grow mx-4 w-full md:w-auto font-mono text-xs flex items-center gap-3">
              <span className="text-slate-400 select-none">Progression Timeline:</span>
              <div className="flex-grow h-2 bg-slate-200 rounded-full overflow-hidden relative cursor-pointer" title="Scrub Timeline">
                <div
                  className="h-full bg-indigo-600 transition-all duration-300"
                  style={{ width: `${((currentSceneIndex + 1) / lesson.video.length) * 100}%` }}
                />
              </div>
              <span className="text-slate-500 select-none">
                Scene {currentSceneIndex + 1}/{lesson.video.length}
              </span>
            </div>

            {/* Mute and Voice Volume Controls */}
            <div className="flex items-center gap-2">
              <button
                onClick={toggleMute}
                id="toggle-audio-mute-btn"
                className={`p-2.5 rounded-xl border border-slate-200 transition-all ${
                  isMuted
                    ? 'bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100'
                    : 'bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
                title={isMuted ? 'Unmute voice' : 'Mute Voice narration'}
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Quick Scene Selectors navigation board */}
          <div id="video-scenes-nav-grid" className="space-y-2">
            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest font-mono">
              Timeline Scene Selector
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
              {lesson.video.map((scene, index) => {
                const isActive = index === currentSceneIndex;
                return (
                  <button
                    key={index}
                    onClick={() => handleSelectSceneDirectly(index)}
                    className={`p-3 text-left rounded-xl text-xs transition-all border ${
                      isActive
                        ? 'border-indigo-500 bg-indigo-50/55 font-bold text-indigo-700 shadow-sm'
                        : 'border-slate-100 bg-white hover:border-slate-300 hover:bg-slate-50 text-slate-600'
                    }`}
                  >
                    <div className="opacity-75 font-mono text-[9px] uppercase tracking-wider mb-0.5">
                      Scene {index + 1} ({scene.visualType})
                    </div>
                    <div className="truncate font-sans font-medium">{scene.title}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
