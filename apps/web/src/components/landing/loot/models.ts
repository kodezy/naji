import { cloak, crown, dragonShield, hornedHelmet, tacticalGloves } from "@/components/landing/loot/models/armor";
import type { Model } from "@/components/landing/loot/models/model";
import { coin, coins, supplyCase } from "@/components/landing/loot/models/treasure";
import { chainWhip, clawKnife, scimitar, sniperRifle, sword } from "@/components/landing/loot/models/weapons";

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
