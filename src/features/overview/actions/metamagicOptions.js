import { METAMAGIC, metamagicCostText } from "@/lib/rules/metamagic";
import TwinnedSpellIcon from "@/assets/actions/metamagic/Metamagic_Twinned_Spell_Icon.webp";
import DistantSpellIcon from "@/assets/actions/metamagic/Metamagic_Distant_Spell_Icon.webp";
import QuickenedSpellIcon from "@/assets/actions/metamagic/Metamagic_Quickened_Spell_Icon.webp";
import SubtleSpellIcon from "@/assets/actions/metamagic/Metamagic_Subtle_Spell_Icon.webp";
import HeightenedSpellIcon from "@/assets/actions/metamagic/Metamagic_Heightened_Spell_Icon.webp";
import ExtendedSpellIcon from "@/assets/actions/metamagic/Metamagic_Extended_Spell_Icon.webp";
import EmpoweredSpellIcon from "@/assets/actions/metamagic/Metamagic_Empowered_Spell_Icon.webp";
import CarefulSpellIcon from "@/assets/actions/metamagic/Metamagic_Careful_Spell_Icon.webp";
import SeekingSpellIcon from "@/assets/actions/metamagic/Seeking_Spell_Icon.webp";

// The rail has room for ten tiles (two columns of five).
export const METAMAGIC_SLOT_COUNT = 10;

// Transmuted Spell has no icon; its tile shows initials instead.
const ICONS = {
  "careful-spell": CarefulSpellIcon,
  "distant-spell": DistantSpellIcon,
  "empowered-spell": EmpoweredSpellIcon,
  "extended-spell": ExtendedSpellIcon,
  "heightened-spell": HeightenedSpellIcon,
  "quickened-spell": QuickenedSpellIcon,
  "subtle-spell": SubtleSpellIcon,
  "twinned-spell": TwinnedSpellIcon,
  "seeking-spell": SeekingSpellIcon,
};

// The rules catalog (names, tabletop wording, costs) dressed for display.
export const METAMAGIC_OPTIONS = METAMAGIC.map((option) => ({
  id: option.id,
  name: option.name,
  icon: ICONS[option.id] ?? null,
  short: option.name.slice(0, 2),
  subtitle: "Sorcerer Metamagic",
  description: option.summary,
  cost: metamagicCostText(option),
  // null for Twinned Spell, whose cost depends on the spell.
  points: option.points,
  note: option.source ? `From ${option.source}.` : undefined,
}));

// The options a character has chosen, in catalog order.
export const knownMetamagicOptions = (knownIds = []) =>
  METAMAGIC_OPTIONS.filter((option) => knownIds.includes(option.id));
