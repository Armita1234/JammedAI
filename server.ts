/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = 3000;

// Enable large payloads for base64 image uploads
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// Initialize Gemini Client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// Helper to parse base64 image strings
function parseBase64Image(dataUri: string) {
  const matches = dataUri.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,(.+)$/);
  if (!matches || matches.length !== 3) {
    return { mimeType: 'image/png', data: dataUri };
  }
  return {
    mimeType: matches[1],
    data: matches[2]
  };
}

// 1. Submit Homework Problem api
app.post('/api/homework/submit', async (req, res) => {
  try {
    const { text, image } = req.body;

    if (!text && !image) {
      res.status(400).json({ error: 'Please provide either a problem description text or an image.' });
      return;
    }

    const contents: any[] = [];
    let promptString = `You are an elite, highly supportive AI Homework Tutor. Your goal is to guide students to understand complex homework problems.
Analyze the provided homework question (from text and/or an image content). 
Solve the problem fully for yourself first. Then, construct a highly detailed analysis response in JSON format.

Your response must fulfill these constraints:
1. "problemDescription": Act as a pristine translator. Transcribe the problem from text and/or image faithfully including any formulas.
2. "topicName": Identify the school topic category.
3. "hints": Create exactly 4 progressive hints.
   - Hint 1: General concept, core principle, or formula needed to approach the problem.
   - Hint 2: The very first analytical or calculation step the user should make.
   - Hint 3: The intermediate step, continuing from Hint 2.
   - Hint 4: A deep guidance pointing the user extremely close to completing the problem, without giving away the final numerical or final categorical answer.
4. "fullSolution": Write the complete step-by-step solution explaining each checkpoint, the exact calculations, and the final solution. This will stay hidden until the user requests hints > 4 times or solves it correctly.
5. "lesson": Create a lesson block containing:
   - "written": A beautiful, readable, Markdown piece explaining the underlying conceptual topic. Use clear headings, list equations clearly, provide an illustrative miniature example, and sum up with rules.
   - "video": A multi-scene sequence storyboard (4 to 6 scenes) forming an interactive "video lesson" that explains this topic in a media style.
     Each scene must have:
     - "id": number
     - "duration": scene duration in seconds (4 to 10)
     - "title": slide subtitle/title
     - "spokenText": the verbal script narration that teaches the user (should play as sound, around 1 to 3 sentences)
     - "visualType": 'intro', 'concept', 'execution', or 'summary'
     - "visualContent": equations, key notes, or text structure to render on-screen
     - "highlightedKeywords": list of words inside 'spokenText' to visually highlight or glow as the voice plays.

Ensure everything is perfectly mathematically correct. Keep the language positive, encouraging, and clear for students.
CRITICAL EXPOSITION MANDATE: Write all exponents, equations, symbols, and formulas EXACTLY like a student would find in a high-quality human math/science textbook or worksheet.
DO NOT USE LATEX FORMAT ($...$, $$, \\[, \\(...\\), etc.) ever under any circumstances anywhere in the output! Instead, write math-book style formulas using clear plain text, spaces, and clean Unicode symbols (such as 'x²', 'Δ', '√', 'π', '±', 'α', 'divided by', '3/4', or proper superscript Unicode characters for powers like 'x²', '10⁵', 'xⁿ').
Write chemical formulas with proper subscripts (e.g., 'CO₂', 'CH₄', 'H₂O', 'O₂') rather than 'CO2', 'CH4', 'H2O', or 'O2'.`;

    contents.push({ text: promptString });

    if (image) {
      const parsed = parseBase64Image(image);
      contents.push({
        inlineData: {
          mimeType: parsed.mimeType,
          data: parsed.data
        }
      });
    }

    if (text) {
      contents.push({ text: `Additional User Provided Context or Problem Text: "${text}"` });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: { parts: contents },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            problemDescription: {
              type: Type.STRING,
              description: 'Clear transcription of the question'
            },
            topicName: {
              type: Type.STRING,
              description: 'General category of the topic'
            },
            hints: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Exactly 4 progressive hints'
            },
            fullSolution: {
              type: Type.STRING,
              description: 'Complete step-by-step resolution of the homework problem'
            },
            lesson: {
              type: Type.OBJECT,
              properties: {
                written: {
                  type: Type.STRING,
                  description: 'Written lesson introducing the topic'
                },
                video: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.INTEGER },
                      duration: { type: Type.INTEGER },
                      title: { type: Type.STRING },
                      spokenText: { type: Type.STRING },
                      visualType: {
                        type: Type.STRING,
                        enum: ['intro', 'concept', 'execution', 'summary']
                      },
                      visualContent: { type: Type.STRING },
                      highlightedKeywords: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING }
                      }
                    },
                    required: ['id', 'duration', 'title', 'spokenText', 'visualType', 'visualContent', 'highlightedKeywords']
                  }
                }
              },
              required: ['written', 'video']
            }
          },
          required: ['problemDescription', 'topicName', 'hints', 'fullSolution', 'lesson']
        }
      }
    });

    if (!response.text) {
      throw new Error('Gemini returned empty transcription text');
    }

    res.json(JSON.parse(response.text));
  } catch (error: any) {
    console.error('Error submitting homework:', error);
    res.status(500).json({ error: error?.message || 'Failed to process homework. Please try again.' });
  }
});

// 2. Check Attempt api
app.post('/api/homework/check', async (req, res) => {
  try {
    const { problemDescription, fullSolution, userAttempt, image } = req.body;

    if (!problemDescription || !fullSolution) {
      res.status(400).json({ error: 'Missing original problem description or solution key.' });
      return;
    }

    if (!userAttempt && !image) {
      res.status(400).json({ error: 'Please provide either your written answer text or attach an image of your solution attempt.' });
      return;
    }

    const contents: any[] = [];
    let promptString = `You are an encouraging AI Homework Tutor. Inspect the student's solution attempt for correctness against the original homework and our target full solution.
Original Problem: "${problemDescription}"
Correct Step-By-Step Solution Key: "${fullSolution}"

Evaluate the student's attempt (image or text). Determine if they got the correct final answer, and if they completed all steps correctly.
Generate a JSON output:
1. "isCorrect": true format ONLY if their final answer and steps are fully correct. Set to false if they have made a mistake, or if their steps are correct but they are incomplete.
2. "feedback":
   - If they are completely correct: congratulate them warmly and confirm they reached the right solution! Use positive, encouraging reinforcement.
   - If they are on the right track but have only completed a part (incomplete): praise their effort, show that they are on the right path, and give a supportive hint on how to make the next step.
   - If they have made a mistake: pinpoint gently where they started going wrong (e.g., "In your calculation of step 2, there appears to be a small sign error", or "Take a close look at unit conversions in your third equation"), explain why, and guide them in the right direction to fix it. Do NOT immediately reveal the final answer. Actively prompt them to try calculating that step again.

Be exceptionally polite, constructive, and friendly. Use formatting and keep feedback readable.
CRITICAL EXPOSITION MANDATE: Write all exponents, equations, symbols, and formulas EXACTLY like a student would find in a high-quality human math/science textbook or worksheet.
DO NOT USE LATEX FORMAT ($...$, $$, \\[, \\(...\\), etc.) ever under any circumstances anywhere in the output! Instead, write math-book style formulas using clear plain text, spaces, and clean Unicode symbols (such as 'x²', 'Δ', '√', 'π', '±', 'α', 'divided by', '3/4', or proper superscript Unicode characters for powers like 'x²', '10⁵', 'xⁿ').
Write chemical formulas with proper subscripts (e.g., 'CO₂', 'CH₄', 'H₂O', 'O₂') rather than 'CO2', 'CH4', 'H2O', or 'O2'.`;

    contents.push({ text: promptString });

    if (image) {
      const parsed = parseBase64Image(image);
      contents.push({
        inlineData: {
          mimeType: parsed.mimeType,
          data: parsed.data
        }
      });
    }

    if (userAttempt) {
      contents.push({ text: `Student's written attempt: "${userAttempt}"` });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: { parts: contents },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            isCorrect: { type: Type.BOOLEAN },
            feedback: { type: Type.STRING }
          },
          required: ['isCorrect', 'feedback']
        }
      }
    });

    if (!response.text) {
      throw new Error('Empty response from Gemini evaluate');
    }

    res.json(JSON.parse(response.text));
  } catch (error: any) {
    console.error('Error checking solution attempt:', error);
    res.status(500).json({ error: error?.message || 'Failed to check your attempt. Please try again.' });
  }
});

// --- ElevenLabs Voice Integration Helpers ---
let memoizedElevenLabsVoices: any[] | null = null;
let lastVoiceFetchTime = 0;

async function getElevenLabsVoices(apiKey: string): Promise<any[]> {
  const now = Date.now();
  // Cache voice list for 2 minutes to minimize API latency & rate limits
  if (memoizedElevenLabsVoices && (now - lastVoiceFetchTime < 120000)) {
    return memoizedElevenLabsVoices;
  }
  
  try {
    const response = await fetch('https://api.elevenlabs.io/v1/voices', {
      method: 'GET',
      headers: {
        'xi-api-key': apiKey
      }
    });
    if (response.ok) {
      const data = (await response.json()) as { voices?: any[] };
      if (data && Array.isArray(data.voices)) {
        memoizedElevenLabsVoices = data.voices;
        lastVoiceFetchTime = now;
        return data.voices;
      }
    } else {
      console.error('ElevenLabs voices API status error:', response.status);
    }
  } catch (err) {
    console.error('Error fetching ElevenLabs voices:', err);
  }
  return memoizedElevenLabsVoices || [];
}

async function fetchVoiceFromLibrary(exactName: string, apiKey: string): Promise<string | null> {
  try {
    console.log(`[ElevenLabs Store] Searching shared voice library for exact name: "${exactName}"`);
    const url = `https://api.elevenlabs.io/v1/shared-voices?search=${encodeURIComponent(exactName)}&page_size=5`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'xi-api-key': apiKey
      }
    });
    if (response.ok) {
      const data = (await response.json()) as { voices?: any[] };
      if (data && Array.isArray(data.voices) && data.voices.length > 0) {
        // Look for exact matches or high-quality first match
        const exactMatch = data.voices.find(v => v.name.toLowerCase() === exactName.toLowerCase());
        if (exactMatch) {
          console.log(`[ElevenLabs Store] Found exact match for library voice "${exactName}": ${exactMatch.name} (${exactMatch.voice_id})`);
          return exactMatch.voice_id;
        }
        const partialMatch = data.voices.find(v => v.name.toLowerCase().includes(exactName.toLowerCase().split(' - ')[0]));
        if (partialMatch) {
          console.log(`[ElevenLabs Store] Found best partial match for library voice "${exactName}": ${partialMatch.name} (${partialMatch.voice_id})`);
          return partialMatch.voice_id;
        }
        console.log(`[ElevenLabs Store] Best default match for library voice "${exactName}": ${data.voices[0].name} (${data.voices[0].voice_id})`);
        return data.voices[0].voice_id;
      } else {
        console.log(`[ElevenLabs Store] No voices returned in public store search for "${exactName}"`);
      }
    } else {
      console.error(`[ElevenLabs Store] API error searching for "${exactName}":`, response.status);
    }
  } catch (err) {
    console.error(`Error searching public library for "${exactName}":`, err);
  }
  return null;
}

async function resolveElevenLabsVoiceId(voiceKey: string, apiKey: string): Promise<string> {
  const vKeyLower = voiceKey.toLowerCase();
  
  // Define exact long names requested from the ElevenLabs voice galleries
  let targetLongName = "";
  if (vKeyLower === 'cody') {
    targetLongName = "Cody - Energetic and Upbeat Educator";
  } else if (vKeyLower === 'sorceress') {
    targetLongName = "The Southern Belle Sorceress";
  } else if (vKeyLower === 'clown') {
    targetLongName = "The Cynical Rodeo Clown";
  } else if (vKeyLower === 'allison') {
    targetLongName = "Allison - Energetic, Clear and Bubbly";
  } else if (vKeyLower === 'vincent') {
    targetLongName = "Michael C. Vincent - Suspenseful Storyteller";
  }

  // A. Check user's added voices first so they can use custom added instances
  const voices = await getElevenLabsVoices(apiKey);
  let matchedVoice = voices.find(v => {
    const n = v.name.toLowerCase();
    return n.includes(targetLongName.toLowerCase()) || 
      n === targetLongName.toLowerCase() ||
      (vKeyLower === 'vincent' && (n.includes('vincent') || n.includes('michael c. vincent'))) ||
      (vKeyLower === 'cody' && n.includes('cody')) ||
      (vKeyLower === 'allison' && n.includes('allison')) ||
      (vKeyLower === 'sorceress' && (n.includes('sorceress') || n.includes('southern belle'))) ||
      (vKeyLower === 'clown' && (n.includes('clown') || n.includes('rodeo clown')));
  });

  if (matchedVoice) {
    console.log(`[ElevenLabs Account] Using user added custom voice for "${voiceKey}": ${matchedVoice.name} (${matchedVoice.voice_id})`);
    return matchedVoice.voice_id;
  }

  // B. Run on-the-fly public Voice Store / Gallery search for the EXACT string they specified
  if (targetLongName) {
    const libVoiceId = await fetchVoiceFromLibrary(targetLongName, apiKey);
    if (libVoiceId) {
      console.log(`[ElevenLabs Gallery] Successfully resolved exact Voice Gallery ID for "${targetLongName}": ${libVoiceId}`);
      return libVoiceId;
    }

    // Try short-hand version store searches if the full name didn't resolve
    let alternativeName = "";
    if (vKeyLower === 'sorceress') {
      alternativeName = "Southern Belle Sorceress";
    } else if (vKeyLower === 'clown') {
      alternativeName = "Cynical Rodeo Clown";
    }
    if (alternativeName) {
      const altVoiceId = await fetchVoiceFromLibrary(alternativeName, apiKey);
      if (altVoiceId) {
        console.log(`[ElevenLabs Gallery] Resolved alternative Voice Gallery ID for "${alternativeName}": ${altVoiceId}`);
        return altVoiceId;
      }
    }
  }
  
  // C. Premium preset Voice Gallery direct mappings if both local account & library search query failures occur
  console.log(`[ElevenLabs Failover] Fallback to prebuilt IDs for "${voiceKey}"`);
  switch (vKeyLower) {
    case 'cody':
      return 'ErXwobaYiN019vkySvjV'; // Antoni: Upbeat & Cheerful
    case 'sorceress':
      return 'EXAVITQu4vr4xnSDXMaL'; // Bella: Soft, clear and charming narration
    case 'clown':
      return 'pNInz6obpgfrHA2A4vvG'; // Adam: Gritty, deep, cynical & dry
    case 'allison':
      return 'piTKgcLEGmPEe24STWN8'; // Nicole: Energetic, clear & bubbly
    case 'vincent':
      return 'JBF2zCBv1cl3Z7uXNsZe'; // George: Suspenseful, dark, warm storyteller
    default:
      return '21m00Tcm4TlvDq8ikWAM'; // Rachel as catch-all
  }
}

// 3. Text-To-Speech api (using Elevenlabs with Gemini 3.1-flash-tts-preview fallback)
app.post('/api/homework/tts', async (req, res) => {
  try {
    const { text, voice } = req.body;
    if (!text) {
      res.status(400).json({ error: 'Text prompt parameter is required for TTS.' });
      return;
    }

    const elevenLabsApiKey = process.env.ELEVENLABS_API_KEY;
    if (elevenLabsApiKey && elevenLabsApiKey.trim() !== '' && elevenLabsApiKey !== 'MY_ELEVENLABS_API_KEY') {
      try {
        console.log(`[ElevenLabs] Synthesizing speech for character "${voice}" using ElevenLabs API...`);
        const voiceId = await resolveElevenLabsVoiceId(voice, elevenLabsApiKey);
        
        const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=pcm_24000`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'xi-api-key': elevenLabsApiKey,
            'accept': 'audio/pcm'
          },
          body: JSON.stringify({
            text: text,
            model_id: 'eleven_multilingual_v2', // Extreme premium voice fidelity
            voice_settings: {
              stability: 0.5,
              similarity_boost: 0.8
            }
          })
        });

        if (!response.ok) {
          const errorDesc = await response.text();
          throw new Error(`ElevenLabs TTS response error: status ${response.status} - ${errorDesc}`);
        }

        const arrayBuffer = await response.arrayBuffer();
        const base64Audio = Buffer.from(arrayBuffer).toString('base64');
        console.log(`[ElevenLabs] Successfully synthesized base64 audio block (size: ${base64Audio.length} bytes)`);
        
        res.json({ audio: base64Audio });
        return;
      } catch (elError: any) {
        console.error('[ElevenLabs] Error during synthesis, falling back to Gemini TTS:', elError?.message || elError);
      }
    }

    // Fallback to Gemini 3.1-flash-tts-preview
    console.log(`[TTS Fallback] Using Gemini 3.1 text-to-speech for character "${voice}"...`);
    let selectedVoice = 'Zephyr';
    let characterInstruction = 'general warm educational tutor';
    
    if (voice === 'Cody') {
      selectedVoice = 'Puck'; // bright, upbeat energy
      characterInstruction = 'You are Cody, an energetic, enthusiastic, and upbeat male educator. Speak in a highly engaging, bubbly, positive, and clear instructional tone. Encourage the student with lots of passion and dynamic emphasis!';
    } else if (voice === 'Sorceress') {
      selectedVoice = 'Kore'; // sweet and clear female
      characterInstruction = 'You are the Southern Belle Sorceress. Speak in a sweet, charming, graceful Southern Belle accent, using polite magic metaphors. Inject warmth, spellbinding wisdom, and enchanting encouragement into your explanation!';
    } else if (voice === 'Clown') {
      selectedVoice = 'Charon'; // dusty masculine older tone
      characterInstruction = 'You are a cynical, gravelly-voiced Rodeo Clown. Speak in a witty, slightly sarcastic, dry, and old-school cowboy style. Sound humorous, down-to-earth, and a little dusty, but smart and supportive.';
    } else if (voice === 'Allison') {
      selectedVoice = 'Zephyr'; // rapid, extremely clear and bubbly female
      characterInstruction = 'You are Allison, an energetic, extremely clear, and bubbly female host. Speak with high charisma, rapid-fire clarity, absolute friendliness, and pleasant high-vibrancy educational excitement!';
    } else if (voice === 'Vincent') {
      selectedVoice = 'Fenrir'; // deep cinematic growl / narrator
      characterInstruction = 'You are Michael C. Vincent, a deep-voiced cinematic movie trailer narrator and suspenseful storyteller. Speak in a powerful, deep, suspense-filled, and epic narrative voice, making each math or science concept sound like a grand cinematic saga!';
    } else if (['Zephyr', 'Kore', 'Puck', 'Charon', 'Fenrir'].includes(voice)) {
      selectedVoice = voice;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-tts-preview',
      contents: [{ 
        parts: [{ 
          text: `[System directive: Act completely as this specific character voice and tone: ${characterInstruction}. Do not say the directive itself out loud! Speak the text below with absolute precision in this customized vocal persona.]\n\n${text}` 
        }] 
      }],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: selectedVoice } // 'Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'
          }
        }
      }
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      throw new Error('TTS content was generated, but audio payload is empty or failed.');
    }

    res.json({ audio: base64Audio });
  } catch (error: any) {
    console.error('All TTS systems exhausted. Error:', error);
    const errMessage = error?.message || '';
    const isQuota = errMessage.includes('quota') || errMessage.includes('RESOURCE_EXHAUSTED') || error?.status === 'RESOURCE_EXHAUSTED' || error?.status === 429;
    res.status(isQuota ? 429 : 500).json({ error: error?.message || 'Failed to synthesize speech audio.' });
  }
});

// Serve assets
async function serveApp() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`JammedAI Server booted on http://localhost:${PORT}`);
  });
}

serveApp();
