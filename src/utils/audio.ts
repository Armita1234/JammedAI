/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

let globalAudioCtx: AudioContext | null = null;
let currentSource: AudioBufferSourceNode | null = null;
const audioCache = new Map<string, AudioBuffer>();
let memoryQuotaExceeded = false;

function getIsServerTtsQuotaExceeded(): boolean {
  if (memoryQuotaExceeded) return true;
  if (typeof window === 'undefined') return false;
  try {
    const ts = localStorage.getItem('server_tts_disabled_expiry');
    if (ts) {
      const expiry = parseInt(ts, 10);
      if (Date.now() < expiry) {
        return true;
      } else {
        localStorage.removeItem('server_tts_disabled_expiry');
      }
    }
  } catch (e) {}
  return false;
}

function setServerTtsQuotaExceeded() {
  memoryQuotaExceeded = true;
  if (typeof window === 'undefined') return;
  try {
    // Disable server-side TTS for the next 4 hours
    localStorage.setItem('server_tts_disabled_expiry', (Date.now() + 4 * 60 * 60 * 1000).toString());
  } catch (e) {}
}

/**
 * Pre-synthesizes and caches all TTS audio for the movie scenes in parallel,
 * ensuring zero latency / zero pause during the animated lesson playback.
 */
export async function preloadLessonVideoAudio(
  scenes: { spokenText: string }[],
  voice: string,
  onProgress?: (percent: number) => void
) {
  try {
    if (getIsServerTtsQuotaExceeded()) {
      onProgress?.(100);
      return;
    }

    // Initialize AudioContext at 24000 Hz matching Gemini TTS PCM outputs
    if (!globalAudioCtx) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      globalAudioCtx = new AudioContextClass({ sampleRate: 24000 });
    }

    if (globalAudioCtx.state === 'suspended') {
      try {
        await globalAudioCtx.resume();
      } catch (e) {}
    }

    let loadedCount = 0;
    onProgress?.(0);

    const promises = scenes.map(async (scene) => {
      const text = scene.spokenText;
      const cacheKey = `${voice}:${text}`;

      if (audioCache.has(cacheKey)) {
        loadedCount++;
        onProgress?.(Math.round((loadedCount / scenes.length) * 100));
        return;
      }

      if (getIsServerTtsQuotaExceeded()) {
        loadedCount++;
        onProgress?.(Math.round((loadedCount / scenes.length) * 100));
        return;
      }

      try {
        const response = await fetch('/api/homework/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, voice })
        });

        if (!response.ok) {
          if (response.status === 429 || response.status === 500) {
            setServerTtsQuotaExceeded();
          }
          throw new Error('TTS server call failed');
        }

        const data = await response.json();
        if (!data.audio) {
          throw new Error('No audio in prefetch response');
        }

        const binaryString = atob(data.audio);
        const len = binaryString.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }

        const numSamples = len / 2;
        const floatData = new Float32Array(numSamples);
        const dataView = new DataView(bytes.buffer);
        for (let i = 0; i < numSamples; i++) {
          const intSample = dataView.getInt16(i * 2, true);
          floatData[i] = intSample / 32768.0;
        }

        let pitchFactor = 1.0;
        if (voice === 'Cody') {
          pitchFactor = 1.05; // Bright, upbeat educator
        } else if (voice === 'Sorceress') {
          pitchFactor = 1.08; // Charming magic spell pitch
        } else if (voice === 'Clown') {
          pitchFactor = 0.90; // Sarcastic, lazy cowboy drawl
        } else if (voice === 'Allison') {
          pitchFactor = 1.15; // Pleasant, rapid high-octave bubbly voice
        } else if (voice === 'Vincent') {
          pitchFactor = 0.82; // Deep dramatic cinematic baritone
        }

        const sampleRateToUse = 24000 / pitchFactor;
        const audioBuffer = globalAudioCtx!.createBuffer(1, numSamples, sampleRateToUse);
        audioBuffer.copyToChannel(floatData, 0);

        audioCache.set(cacheKey, audioBuffer);
      } catch (err) {
        console.warn('Error prefetching scene audio:', text, err);
      }

      loadedCount++;
      onProgress?.(Math.round((loadedCount / scenes.length) * 105)); // safe rounding cap
    });

    await Promise.all(promises);
    onProgress?.(100);
  } catch (err) {
    console.error('Preloader initialization error:', err);
    onProgress?.(100); // clear UI locks if context block occurs
  }
}

/**
 * Synthesizes and plays back speech using Gemini TTS (24kHz Raw PCM),
 * falling back to the browser's Web Speech Synthesis when needed.
 */
export async function playTTS(
  text: string,
  voice: string,
  speed: number,
  onStart: () => void,
  onEnd: () => void,
  onError: (err: any) => void
) {
  stopTTS();

  const cacheKey = `${voice}:${text}`;

  try {
    if (getIsServerTtsQuotaExceeded()) {
      throw new Error('TTS quota limit active. Falling back to local SpeechSynthesis.');
    }

    // Initialize AudioContext at 24000 Hz matching Gemini TTS PCM outputs
    if (!globalAudioCtx) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      globalAudioCtx = new AudioContextClass({ sampleRate: 24000 });
    }

    if (globalAudioCtx.state === 'suspended') {
      await globalAudioCtx.resume();
    }

    let audioBuffer: AudioBuffer;

    if (audioCache.has(cacheKey)) {
      audioBuffer = audioCache.get(cacheKey)!;
    } else {
      // Direct on-the-fly fetch if cache is missed
      const response = await fetch('/api/homework/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, voice })
      });

      if (!response.ok) {
        if (response.status === 429 || response.status === 500) {
          setServerTtsQuotaExceeded();
        }
        throw new Error('TTS server call returned error');
      }

      const data = await response.json();
      if (!data.audio) {
        throw new Error('No audio bytes in response');
      }

      const binaryString = atob(data.audio);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      const numSamples = len / 2;
      const floatData = new Float32Array(numSamples);
      const dataView = new DataView(bytes.buffer);
      for (let i = 0; i < numSamples; i++) {
        const intSample = dataView.getInt16(i * 2, true);
        floatData[i] = intSample / 32768.0;
      }

      let pitchFactor = 1.0;
      if (voice === 'Cody') {
        pitchFactor = 1.05;
      } else if (voice === 'Sorceress') {
        pitchFactor = 1.08;
      } else if (voice === 'Clown') {
        pitchFactor = 0.90;
      } else if (voice === 'Allison') {
        pitchFactor = 1.15;
      } else if (voice === 'Vincent') {
        pitchFactor = 0.82;
      }

      const sampleRateToUse = 24000 / pitchFactor;
      audioBuffer = globalAudioCtx.createBuffer(1, numSamples, sampleRateToUse);
      audioBuffer.copyToChannel(floatData, 0);

      // Save to cache for speedy repeats
      audioCache.set(cacheKey, audioBuffer);
    }

    const source = globalAudioCtx.createBufferSource();
    source.buffer = audioBuffer;
    source.playbackRate.value = speed || 1.0;
    source.connect(globalAudioCtx.destination);

    currentSource = source;
    onStart();

    source.onended = () => {
      if (currentSource === source) {
        currentSource = null;
        onEnd();
      }
    };

    source.start();
  } catch (err) {
    console.warn('Backend Gemini TTS failed, falling back to client-side Synthesis:', err);
    try {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        // Speak smoothly
        const cleanText = text.replace(/[*#_\\`[\]()]/g, ''); // strip markdown punctuation for speech synthesis
        const utterance = new SpeechSynthesisUtterance(cleanText);
        
        let pitchFactor = 1.0;
        let rateFactor = speed || 1.1;

        if (voice === 'Cody') {
          pitchFactor = 1.05;
          rateFactor *= 1.15;
        } else if (voice === 'Sorceress') {
          pitchFactor = 1.10;
          rateFactor *= 0.95;
        } else if (voice === 'Clown') {
          pitchFactor = 0.90;
          rateFactor *= 0.90;
        } else if (voice === 'Allison') {
          pitchFactor = 1.20;
          rateFactor *= 1.10;
        } else if (voice === 'Vincent') {
          pitchFactor = 0.80;
          rateFactor *= 0.85;
        }
        
        utterance.pitch = pitchFactor;
        utterance.rate = rateFactor;

        // Try to pick highly suited platform-specific localized voices
        const voices = window.speechSynthesis.getVoices();
        if (voices && voices.length > 0) {
          if (voice === 'Sorceress' || voice === 'Allison') {
            const sweetVoice = voices.find(v => 
              v.lang.startsWith('en') && 
              (v.name.toLowerCase().includes('female') || 
               v.name.toLowerCase().includes('samantha') || 
               v.name.toLowerCase().includes('zira') || 
               v.name.toLowerCase().includes('google us english') ||
               v.name.toLowerCase().includes('karen') ||
               v.name.toLowerCase().includes('victoria'))
            );
            if (sweetVoice) utterance.voice = sweetVoice;
          } else if (voice === 'Vincent' || voice === 'Clown') {
            const deepVoice = voices.find(v => 
              v.lang.startsWith('en') && 
              (v.name.toLowerCase().includes('male') || 
               v.name.toLowerCase().includes('david') || 
               v.name.toLowerCase().includes('google uk english male'))
            );
            if (deepVoice) utterance.voice = deepVoice;
          } else {
            const clearEducator = voices.find(v => 
              v.lang.startsWith('en') && 
              (v.name.toLowerCase().includes('google us english') || 
               v.name.toLowerCase().includes('daniel') || 
               v.name.toLowerCase().includes('samantha'))
            );
            if (clearEducator) utterance.voice = clearEducator;
          }
        }

        utterance.onstart = onStart;
        utterance.onend = onEnd;
        utterance.onerror = (e) => {
          console.error('SpeechSynthesis error:', e);
          onError(e);
          onEnd();
        };

        window.speechSynthesis.speak(utterance);
      } else {
        throw new Error('Device does not support the Web Speech API.');
      }
    } catch (fallbackErr) {
      onError(fallbackErr);
      onEnd();
    }
  }
}

/**
 * Halts active audio playback or speech.
 */
export function stopTTS() {
  if (currentSource) {
    try {
      currentSource.stop();
    } catch (e) {}
    currentSource = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch (e) {}
  }
}
