import type { PolishOptions } from "@/lib/audio/dsp";
import type { Engine } from "@/lib/audio/denoise-types";

export type StudioSettings = PolishOptions & { engine: Engine; strength: number; deess?: boolean; gate?: boolean };

/**
 * Studio starting settings per page. Kept out of the "use client" NoiseStudio module so server pages
 * get the real objects (a server import from a client module is only a reference).
 */
export const PRESETS = {
  noise: { engine: "ai", strength: 85, rumble: true, hum: "auto", clarity: false, leveler: false, loudness: "off" },
  enhance: { engine: "ai", strength: 75, rumble: true, hum: "auto", clarity: true, leveler: true, loudness: "-14" },
  podcast: { engine: "ai", strength: 80, rumble: true, hum: "auto", clarity: true, leveler: true, loudness: "-16" },
  hum: { engine: "ai", strength: 60, rumble: true, hum: "auto", clarity: false, leveler: false, loudness: "off" },
} satisfies Record<string, StudioSettings>;
