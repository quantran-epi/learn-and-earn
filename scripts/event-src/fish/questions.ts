import { FISH_POOL as POOL } from '../../../js/fish-data.js';
export interface QuizQuestion { id: string; q: string; options: string[]; answer: number; why?: string; }
export const FISH_POOL: QuizQuestion[] = POOL as QuizQuestion[];
