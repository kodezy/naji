import { cloak, crown, dragonShield, hornedHelmet, tacticalGloves } from "@/features/landing/loot/models/armor";
import type { Model } from "@/features/landing/loot/models/model";
import { coin, coins, supplyCase } from "@/features/landing/loot/models/treasure";
import { chainWhip, clawKnife, scimitar, sniperRifle, sword } from "@/features/landing/loot/models/weapons";

export const MODELS = {
  supplyCase,
  coin,
  chainWhip,
  hornedHelmet,
  tacticalGloves,
  scimitar,
  dragonShield,
  clawKnife,
  crown,
  sword,
  coins,
  cloak,
  sniperRifle,
} satisfies Record<string, Model>;

export type ModelName = keyof typeof MODELS;
