import V2SlotTile from "./V2SlotTile";
import { useCharacterStats } from "../../../state/CharacterStatsContext";

const WEAPON_PROFILES = {
  longsword: { ability: "STR", die: "1d10", type: "slashing" },
  spear: { ability: "STR", die: "1d8", type: "piercing" },
  javelin: { ability: "STR", die: "1d6", type: "piercing" },
  shield: null,
};

const formatBonus = (value) => (value >= 0 ? `+${value}` : `${value}`);

const formatDamage = (die, mod) => {
  if (mod === 0) return die;
  return `${die}${mod > 0 ? "+" : ""}${mod}`;
};

const buildStats = (item, modifiers, proficiencyBonus) => {
  if (!item) {
    return { attack: "+0", damage: "—", type: "" };
  }
  const profile = WEAPON_PROFILES[item.id];
  if (!profile) {
    return { attack: "—", damage: "—", type: "" };
  }
  const abilityMod = modifiers[profile.ability] ?? 0;
  return {
    attack: formatBonus(abilityMod + proficiencyBonus),
    damage: formatDamage(profile.die, abilityMod),
    type: profile.type,
  };
};

const V2CombatReadout = ({ mainHand, offHand, ranged, armorClass = 18 }) => {
  const { modifiers, proficiencyBonus } = useCharacterStats();
  const meleeStats = buildStats(mainHand, modifiers, proficiencyBonus);
  const rangedStats = buildStats(ranged, modifiers, proficiencyBonus);

  return (
    <section className="v2-combat-readout" aria-label="Combat readout">
      <div className="v2-combat-tile is-melee">
        <V2SlotTile
          item={mainHand}
          slotLabel="Main hand"
          slotGlyph="⚔"
          size="large"
          equippedBy={mainHand ? "Sariel" : null}
        />
        <div className="v2-combat-tile-body">
          <span className="v2-combat-tile-label">Melee</span>
          <span className="v2-combat-tile-value">{meleeStats.attack}</span>
          <span className="v2-combat-tile-detail">{meleeStats.damage}</span>
        </div>
      </div>

      <div className="v2-combat-tile is-ac">
        <div className="v2-combat-ac-shield" aria-hidden="true">
          <span className="v2-combat-ac-value">{armorClass}</span>
        </div>
        <span className="v2-combat-tile-label">AC</span>
      </div>

      <div className="v2-combat-tile is-ranged">
        <V2SlotTile
          item={ranged}
          slotLabel="Ranged"
          slotGlyph="🏹"
          size="large"
          equippedBy={ranged ? "Sariel" : null}
        />
        <div className="v2-combat-tile-body">
          <span className="v2-combat-tile-label">Ranged</span>
          <span className="v2-combat-tile-value">{rangedStats.attack}</span>
          <span className="v2-combat-tile-detail">{rangedStats.damage}</span>
        </div>
      </div>

      {offHand !== undefined && offHand !== null && (
        <div className="v2-combat-tile is-offhand">
          <V2SlotTile
            item={offHand}
            slotLabel="Off hand"
            slotGlyph="◐"
            size="medium"
            equippedBy="Sariel"
          />
        </div>
      )}
    </section>
  );
};

export default V2CombatReadout;
