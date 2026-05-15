export type Language = 'en' | 'id' | 'cn';

export interface FlashCard {
  id: string;
  translations: Record<Language, string>;
  pronunciations: Record<Language, string>;
  imageUrl: string;
  category?: string;
  createdAt: number;
}

export interface UserProgress {
  cardId: string;
  userId: string;
  correctCount: number;
  incorrectCount: number;
  lastSeen: number;
  difficultyScore: number; // SRS weight
}

export type AppState = 'HOME' | 'LEARN' | 'QUIZ' | 'ADD' | 'RESULT';
