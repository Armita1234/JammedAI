/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { HomeworkAnalysis, UserSettings } from './types';
import ProblemSubmission from './components/ProblemSubmission';
import HintViewer from './components/HintViewer';
import AttemptSubmitter from './components/AttemptSubmitter';
import LessonViewer from './components/LessonViewer';
import {
  GraduationCap,
  Sparkles,
  ChevronLeft,
  BookOpen,
  HelpCircle,
  Award,
  Lightbulb,
  Compass,
  ArrowRight,
  Sliders,
  Settings,
  Eye,
  Type,
  Volume2,
  Rabbit,
  Activity,
  Ruler,
  Play,
  Square
} from 'lucide-react';

import { playTTS, stopTTS } from './utils/audio';
import { formatMathSymbols, bionify } from './utils/mathFormatter';

const NARRATORS = [
  {
    id: 'Cody' as const,
    name: 'Cody',
    subtitle: 'Energetic & Upbeat Educator',
    emoji: '🎓',
    colorClass: 'from-blue-400 to-indigo-500 bg-blue-500/10 text-blue-500 border-blue-500/30',
    selectedClass: 'border-blue-500 bg-blue-500/10 shadow-lg shadow-blue-500/20 ring-2 ring-blue-500/40',
    activeGlowColor: 'bg-blue-500',
    intro: "A highly energetic, upbeat male narrator and educator. Cody brings absolute excitement, positive encouragement, and bright clarity to even the toughest school subjects!",
    role: "Energetic Guide"
  },
  {
    id: 'Sorceress' as const,
    name: 'Sorceress',
    subtitle: 'Southern Belle Sorceress',
    emoji: '🔮',
    colorClass: 'from-purple-400 to-pink-500 bg-purple-500/10 text-purple-500 border-purple-500/30',
    selectedClass: 'border-purple-500 bg-purple-500/10 shadow-lg shadow-purple-500/20 ring-2 ring-purple-500/40',
    activeGlowColor: 'bg-purple-500',
    intro: "Saves the study day with sugar, spice, and magical wisdom! Speaks with a charming Southern accent, turning learning formulas into delightful incantations.",
    role: "Magical Mentor"
  },
  {
    id: 'Clown' as const,
    name: 'Rodeo Clown',
    subtitle: 'Cynical Rodeo Clown',
    emoji: '🤠',
    colorClass: 'from-orange-400 to-amber-600 bg-orange-500/10 text-orange-500 border-orange-500/30',
    selectedClass: 'border-orange-500 bg-orange-500/10 shadow-lg shadow-orange-500/20 ring-2 ring-orange-500/40',
    activeGlowColor: 'bg-orange-500',
    intro: "A bit cynical, sarcastic, and gritty, but deeply helpful. Speaks in a dry, gravelly cowboy drawl that brings funny remarks and practical shortcuts to your questions.",
    role: "Sarcastic Sage"
  },
  {
    id: 'Allison' as const,
    name: 'Allison',
    subtitle: 'Energetic, Clear & Bubbly',
    emoji: '☀️',
    colorClass: 'from-yellow-400 to-pink-400 bg-yellow-500/10 text-yellow-500 border-yellow-500/30',
    selectedClass: 'border-yellow-500 bg-yellow-500/10 shadow-lg shadow-yellow-500/20 ring-2 ring-yellow-500/40',
    activeGlowColor: 'bg-yellow-500',
    intro: "Super bouncy, friendly, and extremely clear-toned! Allison's cheerful high-vibrancy female voice ensures learning is an incredibly warm, welcoming experience.",
    role: "Bubbly Beacon"
  },
  {
    id: 'Vincent' as const,
    name: 'Michael C. Vincent',
    subtitle: 'Suspenseful Storyteller',
    emoji: '🎙️',
    colorClass: 'from-rose-500 to-slate-800 bg-rose-500/10 text-rose-500 border-rose-500/30',
    selectedClass: 'border-rose-500 bg-rose-500/10 shadow-lg shadow-rose-500/20 ring-2 ring-rose-500/40',
    activeGlowColor: 'bg-rose-500',
    intro: "A grand, cinematic storyteller with a deep, booming, suspenseful voice. Michael presents math equations and science laws as epic, nail-biting adventure plots!",
    role: "Epic Storyteller"
  },
];

export default function App() {
  const [course, setCourse] = useState<string>('Math');
  const [activeAnalysis, setActiveAnalysis] = useState<HomeworkAnalysis | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [activeSegment, setActiveSegment] = useState<'tutoring' | 'lesson'>('tutoring');
  const [problemSolvedFlag, setProblemSolvedFlag] = useState(false);

  const handleSubmitHomework = async (text: string, imageData: string | null) => {
    setIsLoading(true);
    setProblemSolvedFlag(false);
    setActiveAnalysis(null);

    try {
      const response = await fetch('/api/homework/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          text: `[Course: ${course}] ${text}`, 
          image: imageData 
        })
      });

      if (!response.ok) {
        throw new Error('Homework submission failed');
      }

      const parsed: HomeworkAnalysis = await response.json();
      setActiveAnalysis(parsed);
      setActiveSegment('tutoring'); // Default to hints first
    } catch (err: any) {
      console.error(err);
      alert(err.message || 'Error executing homework analysis. Please check credentials or try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const resetCurrentSession = () => {
    const confirmReset = window.confirm("Are you sure you want to exit the current homework session? If you exit, current step progress will be lost.");
    if (confirmReset) {
      setActiveAnalysis(null);
      setProblemSolvedFlag(false);
    }
  };

  const handleSuccessfulSolve = () => {
    setProblemSolvedFlag(true);
  };

  const [settings, setSettings] = useState<UserSettings>({
    theme: 'light',
    textSize: 'standard',
    focusRuler: false,
    bionicReading: false,
    dyslexicFont: false,
    voice: 'Cody',
    speed: 1.0,
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('ts-standard', 'ts-large', 'ts-huge');
    root.classList.add(`ts-${settings.textSize}`);
  }, [settings.textSize]);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [rulerY, setRulerY] = useState(0);
  const [isPlayingSample, setIsPlayingSample] = useState(false);
  const [playingSampleVoice, setPlayingSampleVoice] = useState<string | null>(null);

  const getSampleTextForVoice = (voiceId: string): string => {
    switch (voiceId) {
      case 'Sorceress':
        return "Well hello there, sugar! Let's solve this little equation with a beautiful sprinkle of Southern magic.";
      case 'Clown':
        return "Howdy. I've seen some messy rodeos, but this problem is a real wild bull. Let's wrestle it down together.";
      case 'Allison':
        return "Hey! I'm Allison! I am so excited to dive into this together! Let's make this explanation super easy and clear!";
      case 'Vincent':
        return "In a world... of infinite variables, one equation stands to challenge us. Gather your courage, for the solution begins now.";
      case 'Cody':
      default:
        return "Hey teammates, Cody here! Let's gear up and blast right through this lesson with high-level upbeat teaching!";
    }
  };

  const playVoiceSample = () => {
    if (isPlayingSample || playingSampleVoice) {
      stopTTS();
      setIsPlayingSample(false);
      setPlayingSampleVoice(null);
      return;
    }

    const textToSpeak = getSampleTextForVoice(settings.voice);
    setIsPlayingSample(true);
    setPlayingSampleVoice(settings.voice);

    playTTS(
      textToSpeak,
      settings.voice,
      settings.speed,
      () => {
        // started
      },
      () => {
        setIsPlayingSample(false);
        setPlayingSampleVoice(null);
      },
      (err) => {
        console.error("Audio preview failed:", err);
        setIsPlayingSample(false);
        setPlayingSampleVoice(null);
      }
    );
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (settings.focusRuler) {
      setRulerY(e.clientY);
    }
  };

  const getThemeWrapperClass = () => {
    let base = "min-h-screen flex flex-col relative overflow-x-hidden transition-all duration-300 ";
    
    // Dyslexic font toggle
    if (settings.dyslexicFont) {
       base += "font-mono tracking-wide leading-relaxed ";
    } else {
       base += "font-sans ";
    }
    
    // Choose gradient theme background
    if (settings.theme === 'dark') {
      base += "bg-gradient-to-tr from-[#0a0b18] via-[#0f112c] to-[#1e1233] text-slate-100 dark-theme ";
    } else if (settings.theme === 'cozy') {
      base += "bg-gradient-to-tr from-[#eadca6] via-[#f8ebd0] to-[#e7da9f] text-[#3c2a14] cozy-theme ";
    } else {
      base += "bg-gradient-to-tr from-[#cfb2f9] via-[#b4c6fc] to-[#fce7f3] text-purple-950 light-theme ";
    }

    // Typography Sizing Context
    if (settings.textSize === 'large') {
      base += "ts-large ";
    } else if (settings.textSize === 'huge') {
      base += "ts-huge ";
    } else {
      base += "ts-standard ";
    }
    
    return base;
  };

  return (
    <div className={getThemeWrapperClass()} onMouseMove={handleMouseMove}>
      
      {/* Soft Painted Cloud silhouettes background for JamHacks sky feeling */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-0 select-none">
        <div className="absolute top-10 -right-20 opacity-40 w-96 h-40 bg-white/70 blur-2xl rounded-full" />
        <div className="absolute top-1/3 -left-32 opacity-50 w-[550px] h-64 bg-white/60 blur-3xl rounded-full" />
        <div className="absolute bottom-24 right-[10%] opacity-40 w-[450px] h-52 bg-white/50 blur-3xl rounded-full" />
        <svg className="absolute top-14 left-[5%] opacity-20 w-72 h-auto text-white fill-current" viewBox="0 0 100 100">
          <path d="M10 50 Q20 35 35 40 Q45 25 60 30 Q75 15 90 35 Q100 50 90 65 Q80 75 70 70 Q55 80 40 75 Q20 80 10 65 Q0 55 10 50 Z" />
        </svg>
        <svg className="absolute bottom-40 right-[35%] opacity-15 w-64 h-auto text-white fill-current" viewBox="0 0 100 100">
          <path d="M15 50 Q25 35 40 38 Q50 20 65 25 Q80 12 95 35 Q105 50 95 68 Q85 78 72 72 Q58 85 42 78 Q22 82 15 65 Z" />
        </svg>
      </div>

      {/* Top Glassmorphic Navigation Bar */}
      <header className="sticky top-0 bg-white/40 backdrop-blur-md border-b border-white/20 z-50 shadow-sm shadow-purple-950/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-purple-600 text-white rounded-xl shadow-md shadow-purple-600/15">
              <GraduationCap className="w-6 h-6 animate-[pulse_2s_infinite]" />
            </div>
            <div>
              <h1 className="text-lg font-black text-purple-950 tracking-tight flex items-center gap-1.5 uppercase font-mono">
                JammedAI<span className="text-[10px] bg-purple-500/10 border border-purple-500/20 px-1.5 py-0.5 rounded text-purple-800 tracking-normal uppercase font-bold">Tutor Mode</span>
              </h1>
              <p className="text-xs text-purple-700/80 font-medium">Hint engine powered by Gemini</p>
            </div>
          </div>

          <button
            onClick={() => setIsSettingsOpen(!isSettingsOpen)}
            id="toggle-customization-settings-btn"
            className={`flex items-center gap-2 text-xs font-mono font-bold px-4 py-2.5 rounded-xl border transition-all shadow-sm ${
              settings.theme === 'dark'
                ? 'bg-slate-900/90 border-slate-700/50 text-indigo-300 hover:border-indigo-400'
                : settings.theme === 'cozy'
                ? 'bg-[#eddcb8]/90 border-[#c5b595] text-[#553b1b] hover:bg-[#eddcb8]'
                : 'bg-white/90 border-purple-200 text-purple-900 hover:border-purple-300'
            }`}
          >
            <Sliders className={`w-4 h-4 text-purple-600 transition-transform ${isSettingsOpen ? 'rotate-90' : ''}`} />
            <span>{isSettingsOpen ? 'Hide settings' : 'Accessibility & Voice'}</span>
          </button>
        </div>
      </header>

      {/* Customizable Settings and Accessibility Deck panel */}
      {isSettingsOpen && (
        <div 
          id="customization-panel-root" 
          className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 mt-6 animate-[fadeIn_0.3s_ease-out] z-20 relative"
        >
          <div className={`p-6 rounded-2xl border backdrop-blur-md shadow-2xl transition-all duration-300 grid grid-cols-1 md:grid-cols-4 gap-6 ${
            settings.theme === 'dark'
              ? 'bg-slate-900/90 border-slate-700/60 shadow-black/80 text-white'
              : settings.theme === 'cozy'
              ? 'bg-[#eddcb8]/95 border-[#c8b796] shadow-amber-900/10 text-[#3c2a14]'
              : 'bg-white/95 border-purple-100 shadow-purple-950/10 text-purple-950'
          }`}>
            
            {/* Column 1: Color Palette Theme */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 font-bold font-mono text-xs uppercase tracking-wider opacity-95">
                <Settings className="w-4 h-4 text-purple-600" />
                <span>Visual Theme Canvas</span>
              </div>
              <div className="flex flex-col gap-2">
                {[
                  { id: 'light', label: '☀️ Standard Light', desc: 'High-contrast purple tint' },
                  { id: 'dark', label: '🌙 Cosmic Space', desc: 'Midnight visual background' },
                  { id: 'cozy', label: '🪵 Sepia Cozy', desc: 'Eye-soothing warm paper' }
                ].map((th) => (
                  <button
                    key={th.id}
                    onClick={() => setSettings(prev => ({ ...prev, theme: th.id as any }))}
                    className={`p-3 text-left rounded-xl border text-xs transition-all ${
                      settings.theme === th.id
                        ? 'border-purple-600 bg-purple-500/10 font-bold scale-[1.02]'
                        : 'border-transparent bg-black/5 hover:bg-black/10 text-current'
                    }`}
                  >
                    <div>{th.label}</div>
                    <div className="opacity-60 text-[10px] mt-0.5">{th.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Column 2: Text Sizing & Readable Font */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 font-bold font-mono text-xs uppercase tracking-wider opacity-95">
                <Type className="w-4 h-4 text-purple-600" />
                <span>Typography Scale</span>
              </div>
              <div className="space-y-2">
                {/* Font Size Selection */}
                <div className="grid grid-cols-3 gap-1 bg-black/10 p-1 rounded-xl">
                  {['standard', 'large', 'huge'].map((sz) => (
                    <button
                      key={sz}
                      onClick={() => setSettings(prev => ({ ...prev, textSize: sz as any }))}
                      className={`py-1.5 px-2 rounded-lg text-[10px] uppercase font-bold tracking-wider transition-all ${
                        settings.textSize === sz
                          ? 'bg-purple-600 text-white shadow-sm'
                          : 'opacity-70 hover:opacity-100 text-current'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>

                {/* Dyslexic Font Toggle */}
                <button
                  type="button"
                  onClick={() => setSettings(prev => ({ ...prev, dyslexicFont: !prev.dyslexicFont }))}
                  className={`w-full p-3 rounded-xl border text-left text-xs transition-all flex items-center justify-between ${
                    settings.dyslexicFont
                      ? 'border-purple-600 bg-purple-500/10 font-bold'
                      : 'border-transparent bg-black/5 hover:bg-black/10 text-current'
                  }`}
                >
                  <div className="max-w-[80%]">
                    <span className="block font-bold">Dyslexic Mono Spacing</span>
                    <span className="opacity-60 text-[9px] block leading-tight mt-0.5">Spreads character matrices strictly</span>
                  </div>
                  <div className={`w-8 h-4 rounded-full relative transition-colors ${settings.dyslexicFont ? 'bg-purple-600' : 'bg-slate-300'}`}>
                    <span className={`absolute top-0.5 w-3 h-3 bg-white rounded-full transition-transform ${settings.dyslexicFont ? 'translate-x-4' : 'translate-x-0'}`} />
                  </div>
                </button>
              </div>
            </div>

            {/* Column 3: Attention Guides */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 font-bold font-mono text-xs uppercase tracking-wider opacity-95">
                <Ruler className="w-4 h-4 text-purple-600" />
                <span>Attention Stabilizers</span>
              </div>
              <div className="space-y-2">
                {/* Focus Ruler Toggle */}
                <button
                  type="button"
                  onClick={() => setSettings(prev => ({ ...prev, focusRuler: !prev.focusRuler }))}
                  className={`w-full p-3 rounded-xl border text-left text-xs transition-all flex items-center justify-between ${
                    settings.focusRuler
                      ? 'border-purple-600 bg-purple-500/10 font-bold'
                      : 'border-transparent bg-black/5 hover:bg-black/10 text-current'
                  }`}
                >
                  <div className="max-w-[80%]">
                    <span className="block font-bold">ADHD Reading Focus Ruler</span>
                    <span className="opacity-60 text-[9px] block leading-tight mt-0.5">Mouse highlighter horizontal guide bar</span>
                  </div>
                  <div className={`w-8 h-4 rounded-full relative transition-colors ${settings.focusRuler ? 'bg-purple-600' : 'bg-slate-300'}`}>
                    <span className={`absolute top-0.5 w-3 h-3 bg-white rounded-full transition-transform ${settings.focusRuler ? 'translate-x-4' : 'translate-x-0'}`} />
                  </div>
                </button>

                {/* Bionic Reading Toggle */}
                <button
                  type="button"
                  onClick={() => setSettings(prev => ({ ...prev, bionicReading: !prev.bionicReading }))}
                  className={`w-full p-3 rounded-xl border text-left text-xs transition-all flex items-center justify-between ${
                    settings.bionicReading
                      ? 'border-purple-600 bg-purple-500/10 font-bold'
                      : 'border-transparent bg-black/5 hover:bg-black/10 text-current'
                  }`}
                >
                  <div className="max-w-[80%]">
                    <span className="block font-bold">Bionic Reading Scan</span>
                    <span className="opacity-60 text-[9px] block leading-tight mt-0.5">Bolds word prefixes to study fast</span>
                  </div>
                  <div className={`w-8 h-4 rounded-full relative transition-colors ${settings.bionicReading ? 'bg-purple-600' : 'bg-slate-300'}`}>
                    <span className={`absolute top-0.5 w-3 h-3 bg-white rounded-full transition-transform ${settings.bionicReading ? 'translate-x-4' : 'translate-x-0'}`} />
                  </div>
                </button>
              </div>
            </div>

            {/* Column 4: Voice synthesis & Speed */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 font-bold font-mono text-xs uppercase tracking-wider opacity-95">
                <Volume2 className="w-4 h-4 text-purple-600" />
                <span>Premium Lesson Voice</span>
              </div>
              <div className="space-y-3">
                {/* Voice Selection Dropdown */}
                <div className="space-y-1">
                  <label htmlFor="voice-profile-dropdown" className="text-[10px] uppercase font-bold tracking-wider opacity-70 block">Select Narrator</label>
                  <select
                    id="voice-profile-dropdown"
                    value={settings.voice}
                    onChange={(e) => {
                      stopTTS();
                      setIsPlayingSample(false);
                      setSettings(prev => ({ ...prev, voice: e.target.value as any }));
                    }}
                    className={`w-full p-2.5 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-purple-500 focus:outline-none border ${
                      settings.theme === 'dark' ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-800'
                    }`}
                  >
                    <option value="Cody">🎓 Cody (Upbeat Educator)</option>
                    <option value="Sorceress">🔮 Sorceress (Southern Belle Spellcaster)</option>
                    <option value="Clown">🤠 Rodeo Clown (Cynical & Sarcastic Cowboy)</option>
                    <option value="Allison">☀️ Allison (Energetic, Clear & Bubbly)</option>
                    <option value="Vincent">🎙️ Michael C. Vincent (Suspenseful Storyteller)</option>
                  </select>
                </div>

                {/* Clickable Active Narrator Avatar Card */}
                {(() => {
                  const activeNarrator = NARRATORS.find(n => n.id === settings.voice) || NARRATORS[0];
                  const isSampling = playingSampleVoice === activeNarrator.id || isPlayingSample;
                  return (
                    <button
                      type="button"
                      onClick={playVoiceSample}
                      id="active-narrator-sampler-card"
                      className={`w-full relative p-3 rounded-xl border text-left flex items-start gap-2.5 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-purple-500 overflow-hidden group cursor-pointer ${
                        settings.theme === 'dark'
                          ? 'bg-slate-950/60 border-slate-800 hover:border-slate-700 hover:bg-slate-900/60 text-slate-200'
                          : settings.theme === 'cozy'
                          ? 'bg-amber-900/5 border-amber-900/10 hover:bg-amber-900/10 text-current'
                          : 'bg-black/5 border-transparent hover:bg-black/10 text-current'
                      } ${isSampling ? 'ring-2 ring-purple-500 border-purple-500/50 bg-purple-500/5' : ''}`}
                    >
                      {/* Decorative atmospheric background glow */}
                      <div className={`absolute -right-4 -bottom-4 w-10 h-10 rounded-full opacity-10 filter blur-sm transition-all duration-300 group-hover:scale-150 ${activeNarrator.activeGlowColor}`} />

                      {/* Mascot Interactive Avatar Graphic */}
                      <div className="relative w-10 h-10 flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 shadow-sm border border-black/5 shrink-0 select-none">
                        <div className={`absolute inset-0 bg-gradient-to-tr ${activeNarrator.colorClass} opacity-80 rounded-xl transition-all duration-300 group-hover:scale-105`} />
                        <span className={`text-xl relative z-10 ${isSampling ? 'animate-float-gentle' : 'group-hover:scale-110 transition-transform'}`}>
                          {activeNarrator.emoji}
                        </span>

                        {/* Sound frequency visualizer bars */}
                        {isSampling && (
                          <div className="absolute inset-x-0 bottom-0.5 flex items-end justify-center gap-0.5 h-3 bg-purple-950/70 rounded-b-lg px-0.5 py-0.5 select-none z-15">
                            <div className="w-[1.5px] bg-white rounded-full bar-anim-1 h-1.5" />
                            <div className="w-[1.5px] bg-white rounded-full bar-anim-2 h-2.5" />
                            <div className="w-[1.5px] bg-white rounded-full bar-anim-3 h-2" />
                            <div className="w-[1.5px] bg-white rounded-full bar-anim-4 h-0.5" />
                          </div>
                        )}
                      </div>

                      {/* Mini Informational details of the active option */}
                      <div className="min-w-0 flex-grow space-y-0.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h5 className="font-extrabold text-xs tracking-tight">{activeNarrator.name}</h5>
                          <span className="text-[8px] px-1 bg-purple-600/10 text-purple-600 dark:text-purple-400 font-mono uppercase font-black rounded">{activeNarrator.role}</span>
                        </div>
                        <p className="text-[9px] opacity-70 font-semibold leading-none">{activeNarrator.subtitle}</p>
                        <p className="text-[9.5px] opacity-80 leading-snug line-clamp-2 pt-0.5">
                          {settings.bionicReading ? bionify(activeNarrator.intro) : activeNarrator.intro}
                        </p>
                        <div className="text-[8.5px] font-black uppercase tracking-wider text-purple-600 dark:text-purple-400 mt-1 select-none flex items-center gap-1">
                          {isSampling ? (
                            <>
                              <Square className="w-2 h-2 fill-current animate-pulse" />
                              <span>Click card to stop sample</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-2 h-2 fill-current" />
                              <span>Click card to listen sample</span>
                            </>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })()}

                {/* Speech rate Speed control slider */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] uppercase font-bold tracking-wider opacity-70">
                    <span>Narration Speed</span>
                    <span className="text-purple-600 font-extrabold">{settings.speed}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.75"
                    max="2.00"
                    step="0.25"
                    value={settings.speed}
                    onChange={(e) => {
                      stopTTS();
                      setIsPlayingSample(false);
                      setSettings(prev => ({ ...prev, speed: parseFloat(e.target.value) }));
                    }}
                    className="w-full accent-purple-600 cursor-pointer"
                  />
                  <div className="flex justify-between text-[9px] opacity-50 font-mono select-none">
                    <span>0.75x</span>
                    <span>1.0x</span>
                    <span>1.5x</span>
                    <span>2.0x</span>
                  </div>
                </div>

                {/* Voice sound sampler module */}
                <div className={`p-3 rounded-xl border space-y-1.5 transition-all text-left ${
                  settings.theme === 'dark' 
                    ? 'bg-slate-950/70 border-slate-800 text-slate-200' 
                    : settings.theme === 'cozy'
                    ? 'bg-[#eddcb8]/40 border-[#d0c1a1] text-[#3c2a14]'
                    : 'bg-slate-50 border-slate-100 text-slate-700'
                }`}>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase tracking-wider font-extrabold opacity-70">Voice Preview</span>
                    <button
                      type="button"
                      onClick={playVoiceSample}
                      id="play-voice-sample-btn"
                      className="flex items-center gap-1.5 py-1 px-2.5 text-[10px] uppercase tracking-wider font-extrabold bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-all active:scale-95 shadow-sm"
                    >
                      {isPlayingSample ? <Square className="w-3 h-3 fill-current" /> : <Play className="w-3 h-3 fill-current" />}
                      <span>{isPlayingSample ? 'Stop' : 'Listen'}</span>
                    </button>
                  </div>
                  <p className="text-[11px] leading-relaxed italic opacity-95 pt-0.5 border-t border-black/5">
                    {settings.bionicReading ? (
                      bionify(formatMathSymbols(getSampleTextForVoice(settings.voice)))
                    ) : (
                      formatMathSymbols(getSampleTextForVoice(settings.voice))
                    )}
                  </p>
                </div>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* Course Selector - on the top of the application, after the accommodations */}
      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 mt-5 z-20 relative">
        <div id="course-selector-box" className={`py-3 px-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-sm transition-all duration-300 ${
          settings.theme === 'dark'
            ? 'bg-slate-900/40 border-slate-800 text-slate-300'
            : settings.theme === 'cozy'
            ? 'bg-[#eddcb8]/20 border-[#d2c2a2] text-[#4a3a25]'
            : 'bg-white/70 border-purple-100 text-purple-950'
        }`}>
          <div className="flex items-center gap-2.5">
            <span className="p-2 bg-purple-600/10 text-purple-600 rounded-xl">
              <BookOpen className="w-4 h-4" />
            </span>
            <div>
              <p className="text-xs font-black uppercase tracking-wider opacity-90 font-mono">Select Active Course Subject</p>
              <p className="text-[10px] opacity-75">Tutor uses this course domain when analyzing and explaining your questions.</p>
            </div>
          </div>
          <div className="flex items-center gap-2 min-w-[200px]">
            <select
              id="course-domain-select"
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              className={`w-full p-2.5 rounded-xl text-xs font-bold focus:ring-2 focus:ring-purple-500 focus:outline-none border cursor-pointer ${
                settings.theme === 'dark' 
                  ? 'bg-slate-950 border-slate-800 text-purple-300' 
                  : 'bg-white border-purple-200 text-purple-900'
              }`}
            >
              <option value="Mathematics">📐 Mathematics (Algebra / Geometry / Calculus)</option>
              <option value="Physics">🚀 Physics (Mechanics / Thermodynamics / Relativity)</option>
              <option value="Biology">🧬 Biology (Genetics / Molecular / Anatomy)</option>
              <option value="Chemistry">🧪 Chemistry (Stoichiometry / Atoms / Organic)</option>
              <option value="Literature">📚 English & Literature (Analysis / Vocabulary)</option>
              <option value="History">🏛️ General History (Epochs / Civics / Timelines)</option>
            </select>
          </div>
        </div>
      </div>

      {/* ADHD Floating Reading Ruler bar overlay */}
      {settings.focusRuler && (
        <div 
          className="fixed left-0 right-0 h-11 bg-purple-500/10 border-y border-purple-500/25 shadow-[0_0_15px_rgba(168,85,247,0.15)] pointer-events-none z-50 transition-all duration-75 ease"
          style={{ top: `${rulerY - 22}px` }}
        />
      )}

      {/* Main Core Work Area */}
      <main className="flex-grow max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 z-10">
        {!activeAnalysis ? (
          /* HOME HUB: ASK QUESTION STATE */
          <div className="space-y-10 max-w-3xl mx-auto py-4">
            
            {/* Visual Hero Banner card */}
            <div className="text-center space-y-4 py-4">
              <div className="inline-flex py-1.5 px-3.5 bg-white/60 backdrop-blur-md rounded-full border border-white/40 items-center gap-1.5 shadow-sm">
                <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                <span className="text-[11px] font-extrabold text-purple-800 uppercase tracking-widest font-mono">Self-paced learning guide</span>
              </div>
              <h2 className="text-3xl md:text-5xl font-extrabold text-purple-950 tracking-tight leading-none">
                Master Homework Independently.
              </h2>
              <p className="text-sm md:text-base text-purple-900/80 max-w-xl mx-auto font-medium">
                Upload a picture of your homework assignment or type your question. We won't just dump the solution—we guide you step-by-step with progressive hints, attempt grading, and voice-narrated animated lessons!
              </p>
            </div>

            {/* Submission Box */}
            <ProblemSubmission onSubmit={handleSubmitHomework} isLoading={isLoading} />

          </div>
        ) : (
          /* ACTIVE SESSION PANEL STATE */
          <div className="space-y-6">
            
            {/* Session Navigation Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 bg-white rounded-2xl p-4 border border-slate-100 shadow-sm">
              <button
                onClick={resetCurrentSession}
                id="back-to-home-btn"
                className="py-2 px-4 rounded-xl text-slate-600 hover:bg-slate-50 font-semibold text-sm transition-all flex items-center gap-1.5"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Submit Different Problem</span>
              </button>

              <div className="flex items-center bg-slate-100 p-1 rounded-xl">
                <button
                  onClick={() => setActiveSegment('tutoring')}
                  id="tab-tutoring"
                  className={`px-5 py-2 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all flex items-center gap-2 ${
                    activeSegment === 'tutoring'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <HelpCircle className="w-4 h-4" />
                  <span>Hints & Attempts</span>
                </button>
                
                <button
                  onClick={() => setActiveSegment('lesson')}
                  id="tab-lesson"
                  className={`px-5 py-2 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all flex items-center gap-2 ${
                    activeSegment === 'lesson'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-indigo-600'
                  }`}
                >
                  <BookOpen className="w-4 h-4" />
                  <span>Topic Lesson Options</span>
                </button>
              </div>
            </div>

            {/* Split Grid View depending on Segment Selected */}
            {activeSegment === 'tutoring' ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                
                {/* Column Left: Progressive Hint Stream */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 font-mono">
                      Step-by-step Progressive hints
                    </h3>
                    {problemSolvedFlag && (
                      <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-full text-xs font-bold flex items-center gap-1">
                        <Award className="w-3.5 h-3.5" /> Solved! Compare work below
                      </span>
                    )}
                  </div>
                  
                  <HintViewer
                    problemDescription={activeAnalysis.problemDescription}
                    topicName={activeAnalysis.topicName}
                    hints={activeAnalysis.hints}
                    fullSolution={activeAnalysis.fullSolution}
                    settings={settings}
                  />
                </div>

                {/* Column Right: Students calculations attempt checker */}
                <div className="space-y-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 font-mono">
                    Evaluation Sandbox
                  </h3>
                  
                  <AttemptSubmitter
                    problemDescription={activeAnalysis.problemDescription}
                    fullSolution={activeAnalysis.fullSolution}
                    onCheckSuccess={handleSuccessfulSolve}
                  />

                  {/* Suggesting Lesson Callout Card */}
                  <div className="bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-100 rounded-2xl p-6 flex items-start gap-4 shadow-inner mt-4">
                    <div className="p-2.5 bg-indigo-100 text-indigo-700 rounded-xl shrink-0">
                      <BookOpen className="w-6 h-6" />
                    </div>
                    <div className="space-y-1">
                      <h4 className="text-sm font-bold text-slate-800">Stuck or want to learn the underlying rules first?</h4>
                      <p className="text-xs text-slate-600 leading-normal">
                        Toggle the **Lesson Options** tab at the top! Gemini generated a lesson specifically tailored to this topic. You can read a written lesson or watch an animated, voice-guided video.
                      </p>
                      <button
                        onClick={() => setActiveSegment('lesson')}
                        className="text-xs font-bold text-indigo-600 hover:text-indigo-700 hover:underline pt-2 inline-flex items-center gap-1"
                      >
                        <span>Open Lesson Center</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>

              </div>
            ) : (
              /* LESSON SEGMENT RENDER SCREEN */
              <div className="animate-fade-in">
                <LessonViewer lesson={activeAnalysis.lesson} topicName={activeAnalysis.topicName} settings={settings} />
              </div>
            )}

          </div>
        )}
      </main>

      {/* App Footer */}
      <footer className="bg-white/30 backdrop-blur-md border-t border-white/20 py-6 mt-12 z-10 font-sans">
        <div className="max-w-7xl mx-auto px-4 text-center text-xs text-purple-900/60 font-mono font-medium">
          © {new Date().getFullYear()} JammedAI • Supporting Constructive self-paced Learning
        </div>
      </footer>

    </div>
  );
}
