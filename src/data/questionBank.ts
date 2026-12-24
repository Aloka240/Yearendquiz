import type { PublicQuestion } from "@/types/quiz";

export const DEFAULT_QUESTIONS: PublicQuestion[] = [
  {
    id: 1,
    question: "What is my most-used phrase or expression?",
    options: [
      "[Your actual catchphrase]",
      "[Another phrase]",
      "[Another phrase]",
      "[Another phrase]",
    ],
  },
  {
    id: 2,
    question: "If we have plans at 5 PM, when am I actually arriving?",
    options: [
      "10 mins early",
      "Right on time",
      "\"On my way\" while still in bed",
      "45 mins late with food",
    ],
  },
  {
    id: 3,
    question: "What do I waste the most money on?",
    options: [
      "Food & coffee",
      "Clothes & shoes",
      "Random impulse buys",
      "Stuff I never actually use",
    ],
  },
  {
    id: 4,
    question: "What is my birthday?",
    options: ["[Correct date]", "[Wrong date]", "[Wrong date]", "[Wrong date]"],
  },
  {
    id: 5,
    question: "What's the fastest way to annoy me?",
    options: [
      "Cancelling plans last minute",
      "Slow walkers",
      "Chewing loudly",
      "Repeating the same question",
    ],
  },
  {
    id: 6,
    question: "What would most likely get me in trouble?",
    options: [
      "Speaking without a filter",
      "Doing something dumb on a dare",
      "Being an accomplice to my friends",
      "Forgetting an important deadline",
    ],
  },
  {
    id: 7,
    question:
      "What's something I could talk about for hours without getting bored?",
    options: [
      "[Your actual interest]",
      "[Another interest]",
      "[Another interest]",
      "[Another interest]",
    ],
  },
  {
    id: 8,
    question: "What's my biggest long-term ambition?",
    options: [
      "[Your actual ambition]",
      "Becoming financially independent",
      "Travelling the world",
      "Living a peaceful, comfortable life",
    ],
  },
  {
    id: 9,
    question: "Pick my ideal weekend:",
    options: [
      "Rot in bed all day",
      "Spontaneous road trip",
      "Late-night food run",
      "Gaming or binge-watching",
    ],
  },
  {
    id: 10,
    question: "If I won a million dollars tomorrow, first thing I'd do?",
    options: [
      "Buy my dream car",
      "Travel the world",
      "Invest & stay quiet",
      "Spoil my family & friends",
    ],
  },
];

export const BONUS_QUESTIONS: PublicQuestion[] = [
  {
    id: 11,
    question: "What is my biggest pet peeve?",
    options: [
      "People who interrupt",
      "People who are unnecessarily rude",
      "People who don't keep their word",
      "People who make everything about themselves",
    ],
  },
  {
    id: 12,
    question: "What is one thing I absolutely cannot resist?",
    options: [
      "A good bargain",
      "Good food",
      "Buying something I've been eyeing",
      "A spontaneous adventure",
    ],
  },
  {
    id: 13,
    question: "What was the first thing I wanted to become when I was a kid?",
    options: [
      "[Actual childhood ambition]",
      "Doctor",
      "Pilot",
      "Businessman / entrepreneur",
    ],
  },
  {
    id: 14,
    question: "What is my toxic trait when texting?",
    options: [
      "Replies in 3 business days",
      "Leaves on seen",
      "Replies in my head & forgets",
      "Sends 10 messages in a row",
    ],
  },
  {
    id: 15,
    question:
      "Which of these would I choose if I had to give up the other three?",
    options: ["Music", "Travelling", "Technology", "Spending time with friends"],
  },
];
