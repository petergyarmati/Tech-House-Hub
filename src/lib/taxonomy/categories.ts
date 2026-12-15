/**
 * Seed definitions for the ten main production categories.
 *
 * This file is only the initial seed. At runtime categories are read from the
 * database, where editors can change descriptions, order and visibility.
 */

export type CategoryGroup = "rhythm-low-end" | "sound-design-production";

export interface SeedCategory {
  name: string;
  slug: string;
  description: string;
  group: CategoryGroup;
  sortOrder: number;
}

export const SEED_CATEGORIES: readonly SeedCategory[] = [
  {
    name: "Kick & Bass",
    slug: "kick-and-bass",
    description:
      "Choosing, layering and tuning kicks, and keeping kick and bass apart through phase, sidechain, transient shaping and low-end gain staging.",
    group: "rhythm-low-end",
    sortOrder: 10,
  },
  {
    name: "Rolling Basslines",
    slug: "rolling-basslines",
    description:
      "Writing and designing moving bass grooves: offbeat and 16th-note patterns, syncopation, variations, and filtered or modulated bass sounds.",
    group: "rhythm-low-end",
    sortOrder: 20,
  },
  {
    name: "Minimal Percussion",
    slug: "minimal-percussion",
    description:
      "Building a sparse rhythmic foundation with hats, shakers, claps, snares, rims, ghost notes and percussion loops.",
    group: "rhythm-low-end",
    sortOrder: 30,
  },
  {
    name: "Clicks & Metallic Sounds",
    slug: "clicks-and-metallic-sounds",
    description:
      "Short clicks, ticks, metallic hits and industrial or foley textures, including layering and making your own one-shots.",
    group: "rhythm-low-end",
    sortOrder: 40,
  },
  {
    name: "Groove & Swing",
    slug: "groove-and-swing",
    description:
      "Swing, shuffle, microtiming, velocity variation, groove templates and how percussion parts interact to make a track move.",
    group: "rhythm-low-end",
    sortOrder: 50,
  },
  {
    name: "FM Percussion",
    slug: "fm-percussion",
    description:
      "Using FM synthesis to design metallic and tonal percussion: ratios, modulation envelopes and original hits.",
    group: "rhythm-low-end",
    sortOrder: 60,
  },
  {
    name: "Flanger & Phaser",
    slug: "flanger-and-phaser",
    description:
      "Flanger and phaser techniques, feedback, resonance and automation for movement in grooves, builds and transitions without cluttering the mix.",
    group: "sound-design-production",
    sortOrder: 70,
  },
  {
    name: "Build-ups & Transitions",
    slug: "build-ups-and-transitions",
    description:
      "Risers, downlifters, impacts, fills, noise sweeps, filter automation and effect throws for tension, release and section changes.",
    group: "sound-design-production",
    sortOrder: 80,
  },
  {
    name: "Tech House Arrangement",
    slug: "tech-house-arrangement",
    description:
      "Structuring a club track: DJ-friendly intros and outros, breakdowns, drops, energy progression and variation without over-arranging.",
    group: "sound-design-production",
    sortOrder: 90,
  },
  {
    name: "Mixing & Mastering",
    slug: "mixing-and-mastering",
    description:
      "Gain staging, EQ, compression, saturation, low-end management, stereo image, clipping, limiting and preparing a final export.",
    group: "sound-design-production",
    sortOrder: 100,
  },
];

export const CATEGORY_GROUP_LABELS: Record<CategoryGroup, string> = {
  "rhythm-low-end": "Rhythm and low end",
  "sound-design-production": "Sound design and production",
};
