import D6_Icon from "../../../../assets/spellcasting/D6_Physical.png";
import Spell_Save_Icon from "../../../../assets/spellcasting/Spell_Save_DC_HUD_Icon.png";
import Gold_Star_Icon from "../../../../assets/layout/left_display/Gold_Star_Icon.png";
import { useCharacterStats } from "../../../state/CharacterStatsContext";
import { SPELL_CASTING_ABILITY } from "../../../data/characterStats";

const formatBonus = (value) => (value >= 0 ? `+${value}` : `${value}`);

const V2SpellcastingPanel = () => {
  const { spellAttack, spellDc } = useCharacterStats();

  const spellcastingStats = [
    {
      key: "ability",
      label: "Spellcasting",
      value: SPELL_CASTING_ABILITY,
      icon: Gold_Star_Icon,
      alt: "Spellcasting ability",
    },
    {
      key: "save",
      label: "Spell Save",
      value: String(spellDc),
      icon: Spell_Save_Icon,
      alt: "Spell save DC",
    },
    {
      key: "attack",
      label: "Spell Attack",
      value: formatBonus(spellAttack),
      icon: D6_Icon,
      alt: "Spell attack",
    },
  ];

  return (
    <article className="v2-overview-panel v2-spellcasting-panel">
      <header className="v2-overview-panel-header">
        <h2>Spellcasting</h2>
      </header>

      <div className="v2-spellcasting-grid">
        {spellcastingStats.map((stat) => (
          <div key={stat.key} className="v2-spellcasting-card">
            <img src={stat.icon} alt={stat.alt} />
            <span className="v2-label">{stat.label}</span>
            <strong>{stat.value}</strong>
          </div>
        ))}
      </div>
    </article>
  );
};

export default V2SpellcastingPanel;
