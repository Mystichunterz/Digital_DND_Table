// The weapon slots with the numbers they produce: to-hit and damage for
// the melee and ranged weapons, and the armour class in between.
const WeaponStats = ({ label, profile, emptyText }) => (
  <div className="combat-stats">
    <span className="combat-label">{label}</span>
    {profile ? (
      <>
        <span className="combat-value">{profile.attack}</span>
        <span className="combat-detail">
          {profile.damage}
          {profile.damageType && ` ${profile.damageType}`}
        </span>
        {(profile.isTwoHanded || profile.range) && (
          <span className="combat-note">
            {profile.isTwoHanded ? "Two-handed" : profile.range}
          </span>
        )}
      </>
    ) : (
      <span className="combat-detail is-empty">{emptyText}</span>
    )}
  </div>
);

const CombatReadout = ({ combat, mainHandTile, offHandTile, rangedTile }) => (
  <section className="combat-readout" aria-label="Weapons and armour class">
    <div className="combat-tile">
      {mainHandTile}
      <WeaponStats label="Melee" profile={combat.melee} emptyText="Unarmed" />
    </div>

    <div className="combat-tile is-offhand">
      {offHandTile}
      <div className="combat-stats">
        <span className="combat-label">Off hand</span>
        <span className="combat-detail">
          {combat.offHandText ?? <span className="is-empty">Free</span>}
        </span>
      </div>
    </div>

    <div className="combat-tile">
      {rangedTile}
      <WeaponStats label="Ranged" profile={combat.ranged} emptyText="None" />
    </div>

    <div
      className="combat-tile is-ac"
      title={
        combat.armorSources.length > 0
          ? `Armour Class from ${combat.armorSources.join(" + ")}`
          : "Armour Class from the sheet"
      }
    >
      <div className="combat-ac-shield" aria-hidden="true">
        <span className="combat-ac-value">{combat.armorClass}</span>
      </div>
      <span className="combat-label">Armour Class</span>
    </div>
  </section>
);

export default CombatReadout;
