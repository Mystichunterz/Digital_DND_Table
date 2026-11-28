import D6_Icon from "@/assets/spellcasting/D6_Physical.png";
import Spell_Save_Icon from "@/assets/spellcasting/Spell_Save_DC_HUD_Icon.png";
import Gold_Star_Icon from "@/assets/layout/left_display/Gold_Star_Icon.webp";

import { formatBonus } from "@/lib/rules/core";
import { useCharacterStats } from "@/state/CharacterStatsContext";

const SpellcastingPanel = () => {
  const { spellcastingAbility, spellDc, spellAttack } = useCharacterStats();

  const spellcastingStats = [
    {
      key: "ability",
      label: "Ability",
      value: spellcastingAbility ?? "—",
      icon: Gold_Star_Icon,
      alt: "Spellcasting ability",
    },
    {
      key: "save",
      label: "Save DC",
      value: String(spellDc),
      icon: Spell_Save_Icon,
      alt: "Spell save DC",
    },
    {
      key: "attack",
      label: "Attack",
      value: formatBonus(spellAttack),
      icon: D6_Icon,
      alt: "Spell attack",
    },
  ];

  return (
    <article className="panel spellcasting-panel">
      <header className="panel-header">
        <h2>Spellcasting</h2>
      </header>

      <div className="spellcasting-grid">
        {spellcastingStats.map((stat) => (
          <div key={stat.key} className="spellcasting-card" title={stat.alt}>
            <img src={stat.icon} alt="" aria-hidden="true" />
            <span className="label">{stat.label}</span>
            <strong>{stat.value}</strong>
          </div>
        ))}
      </div>
    </article>
  );
};

export default SpellcastingPanel;
