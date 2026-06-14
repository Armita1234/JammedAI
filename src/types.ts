/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface VideoScene {
  id: number;
  duration: number; // in seconds
  title: string;
  spokenText: string;
  visualType: 'intro' | 'concept' | 'execution' | 'summary';
  visualContent: string; // formulas, steps, or bullet-points
  highlightedKeywords: string[]; // key terms or variables to highlight during narrative
}

export interface HomeworkLesson {
  written: string; // Markdown formatted educational article
  video: VideoScene[]; // Storyboard scene sequences representing the video lesson
}

export interface HomeworkAnalysis {
  problemDescription: string;
  topicName: string;
  hints: string[]; // Exactly 4 progressive hints
  fullSolution: string; // Full step-by-step solution (hidden by default)
  lesson: HomeworkLesson;
}

export interface CheckAttemptRequest {
  problemDescription: string;
  fullSolution: string;
  userAttempt: string;
  image?: string; // Optional base64 image of attempt
}

export interface CheckAttemptResult {
  isCorrect: boolean;
  feedback: string; // Guiding and diagnostic feedack, no direct answer reveal unless fully solved
}

export interface UserSettings {
  theme: 'light' | 'dark' | 'cozy';
  textSize: 'standard' | 'large' | 'huge';
  focusRuler: boolean;
  bionicReading: boolean;
  dyslexicFont: boolean;
  voice: 'Cody' | 'Sorceress' | 'Clown' | 'Allison' | 'Vincent' | 'Antoni' | 'Bella' | 'Adam' | 'Nicole' | 'George';
  speed: number;
}
