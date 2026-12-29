import type { ComponentType } from "react";
import {
  ChaosScene,
  ChooseScene,
  CityScene,
  HostScene,
  JoinScene,
  PlayScene,
  SquadScene,
  TogetherScene,
} from "./scenes";

export type Scene = {
  key: string; // also its color, .is-<key> in film.css
  title: [string, string]; // two lines, read as one
  words: string; // the scene for someone who can't see it
  ms: number; // how long it plays before the next one
  Stage: ComponentType;
};

export const STORY: Scene[] = [
  {
    key: "chaos",
    title: ["Who's in?", "Nobody knows"],
    words: "Organizing a game in a group chat is a mess. Questions pile up and nobody can count.",
    ms: 3900,
    Stage: ChaosScene,
  },
  {
    key: "together",
    title: ["SQUAD gets", "everyone in"],
    words: "SQUAD keeps the players, the time and the place of a game together.",
    ms: 3700,
    Stage: TogetherScene,
  },
  {
    key: "city",
    title: ["Find a game", "in your city"],
    words: "See games in eight sports on a map or in a list, and how many spots are left.",
    ms: 4600,
    Stage: CityScene,
  },
  {
    key: "join",
    title: ["Ask to join", "Get your spot"],
    words: "Request a spot. When the organizer approves, your spot is confirmed.",
    ms: 4400,
    Stage: JoinScene,
  },
  {
    key: "host",
    title: ["Host your", "own game"],
    words: "Choose the sport, time, place and number of players, then share it with friends.",
    ms: 4600,
    Stage: HostScene,
  },
  {
    key: "choose",
    title: ["You choose", "who plays"],
    words:
      "As the organizer you approve the players. When the game is full, the rest wait in line.",
    ms: 4700,
    Stage: ChooseScene,
  },
  {
    key: "play",
    title: ["Show up", "and play"],
    words: "Everyone gets a reminder, a game chat and directions to the place.",
    ms: 4700,
    Stage: PlayScene,
  },
  {
    key: "squad",
    title: ["Eight sports", "One SQUAD"],
    words: "Football, basketball, tennis, volleyball, padel, running, gym and swimming.",
    ms: 3000,
    Stage: SquadScene,
  },
];
