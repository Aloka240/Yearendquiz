export interface QuizQuestion {
  id: number;
  question: string;
  options: string[];
  correct_index: number;
}

export interface PublicQuestion {
  id: number;
  question: string;
  options: string[];
}

export interface LeaderboardEntry {
  player_name: string;
  score: number;
  created_at: string;
}
