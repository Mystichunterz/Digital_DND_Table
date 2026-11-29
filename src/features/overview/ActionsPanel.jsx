import {
  Fragment,
  Suspense,
  lazy,
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";
import { buildActionRoll, pickRollKind } from "@/lib/avrae";
import {
  CONDITIONS,
  collectActionBlockers,
  collectRollEffects,
  sumExtraActions,
} from "@/data/conditionsCatalog";
import { metamagicCost } from "@/lib/rules/metamagic";
import { performRoll, useCombatSettings } from "@/state/combat";
import { useConditions } from "@/state/ConditionsContext";
import { useSlice } from "@/state/characterStore";
import { useCharacterStats } from "@/state/CharacterStatsContext";
import { useHealth } from "@/state/useHealth";
import { useInventory, wieldsOneHandedMelee } from "@/state/inventory";
import { useHitDice } from "@/state/useHitDice";
import { restCompanions } from "@/state/companions";
import { ResourceBar, RestControls } from "./ResourcePips";
import { SINGLE_RESOURCES } from "./resource-pips/catalog";
import { getActionCost } from "./actions/resources";
import {
  PREPARED_TAB_LABELS_BY_CLASS,
  isActionLockedForPreparation,
} from "./spellbook/preparedSpells";
import {
  CATEGORY_TABS,
  FILTER_TABS,
  SECTION_CONFIG,
  SECTION_SLOT_COUNT,
  TOTAL_SECTION_COLUMNS,
} from "./actions/sectionLayout";
import { sectionLayoutsSlice } from "./actions/slices";
import MetamagicTray from "./actions/MetamagicTray";
import { knownMetamagicOptions } from "./actions/metamagicOptions";
import RollToast from "./actions/RollToast";
import RollModeToggle from "./actions/RollModeToggle";
import RollLogButton from "./actions/RollLogButton";
import OptionTabStrip from "./actions/OptionTabStrip";
import ActionsLayoutControls from "./actions/ActionsLayoutControls";
// SpellbookOverlay only mounts when the user opens the spellbook
// (and never on the Overview boot path). Code-split it so its
// metamagic icon imports + SpellbookRow popup tree don't sit on
// the initial chunk.
const SpellbookOverlay = lazy(() => import("./spellbook/SpellbookOverlay"));
// Likewise the short-rest dialog, which only opens from the rest button.
const ShortRestDialog = lazy(() => import("./ShortRestDialog"));
import { ActionTile, EmptyActionTile } from "./actions/ActionTile";
import { useDividerDrag } from "./actions/useDividerDrag";
import { useSpellbookOverlayPosition } from "./spellbook/useSpellbookOverlayPosition";
import {
  SHORT_REST_RESOURCE_KEYS,
  useActionResources,
} from "./actions/useActionResources";
import { useSpellbookIconRenderers } from "./spellbook/useSpellbookIconRenderers";
import { useSpellbookData } from "./spellbook/useSpellbookData";
import { useActionDragDrop } from "./actions/useActionDragDrop";
import { useLayoutTransfer } from "./actions/useLayoutTransfer";
import { usePreparedSpellsState } from "./spellbook/usePreparedSpellsState";
import { useRollToast } from "./actions/useRollToast";
import { useActionsCatalog } from "./actions/useActionsCatalog";
import { useEscapeKey } from "./actions/useEscapeKey";

const ActionsPanel = () => {
  const [activeFilter, setActiveFilter] = useState("all");
  const {
    gridClusterRef,
    sectionColumns,
    setSectionColumns,
    draggedDivider,
    dragPreviewRatio,
    startDividerDrag,
    resetDividers,
  } = useDividerDrag();
  const [sectionLayouts, setSectionLayouts] = useSlice(sectionLayoutsSlice);
  const {
    draggedAction,
    dropTarget,
    handleSpellbookDragStart,
    handleSpellbookDragEnd,
    handleTileDragStart,
    handleTileDragEnd,
    handleTileDragOver,
    handleTileDrop,
  } = useActionDragDrop({ setSectionLayouts, activeFilter });
  const [isSpellbookOpen, setIsSpellbookOpen] = useState(false);
  const [isShortRestOpen, setIsShortRestOpen] = useState(false);
  const [activeSpellbookTab, setActiveSpellbookTab] = useState("paladin");
  const {
    spellbookPopupRef,
    spellbookPosition,
    spellbookDragState,
    handleHeaderPointerDown: handleSpellbookHeaderPointerDown,
  } = useSpellbookOverlayPosition({ isOpen: isSpellbookOpen });
  const {
    transferMessage: layoutTransferMessage,
    fileInputRef: layoutFileInputRef,
    exportLayoutAsJson,
    triggerLayoutImport,
    importLayoutFromJson,
  } = useLayoutTransfer({ sectionLayouts, setSectionLayouts });
  const {
    preparedSpellIds,
    preparedLimitsByClass,
    togglePreparedSpell,
    updatePreparedLimit,
    resetPreparedLimits,
  } = usePreparedSpellsState();
  const { rollToast, setRollToast } = useRollToast();
  const {
    activeConditions,
    applyCondition,
    adjustConditionLevel,
    tickConditions,
  } = useConditions();
  const { tokenValues, sheet } = useCharacterStats();
  // The rail lists the Metamagic chosen on the sheet; a character with
  // none (every non-sorcerer, and a sorcerer below 3rd level) has no rail.
  const knownMetamagic = useMemo(
    () => knownMetamagicOptions(sheet.metamagic),
    [sheet.metamagic],
  );
  const hasMetamagic = knownMetamagic.length > 0;
  const { restoreToFull: restoreHealthToFull } = useHealth();
  const { recoverOnLongRest: recoverHitDice } = useHitDice();
  const {
    inventory,
    catalog: inventoryCatalog,
    adjustQuantity: adjustInventoryQuantity,
  } = useInventory();
  // A tile for something carried (javelins, potions) counts what is in
  // the bag; other tiles keep the number written in the manifest.
  const quantityFor = (item) =>
    inventoryCatalog[item.id]
      ? (inventory.quantities[item.id] ?? 0)
      : item.quantity;
  const extraActions = sumExtraActions(activeConditions);
  const { settings: combatSettings, updateSettings: updateCombatSettings } =
    useCombatSettings();
  const isGwmActive = combatSettings.gwm;
  const rollEffects = useMemo(
    () => collectRollEffects(activeConditions),
    [activeConditions],
  );
  // Stunned, Paralyzed, Lethargic, …: no actions, bonus actions or
  // reactions until the condition is removed.
  const actionBlockers = useMemo(
    () => collectActionBlockers(activeConditions),
    [activeConditions],
  );
  const blockedBy =
    actionBlockers.length > 0 ? actionBlockers.join(", ") : null;
  // The grip Dueling needs, from what is equipped.
  const wielding = useMemo(
    () => ({
      oneHandedMelee: wieldsOneHandedMelee(inventory, inventoryCatalog),
    }),
    [inventory, inventoryCatalog],
  );
  // The action whose last attack roll was a natural 20: its next damage
  // roll is rolled as a critical hit.
  const pendingCritRef = useRef(null);
  const {
    resources,
    setResources,
    resourceMax,
    effectiveResourceMax,
    restoreLongRestResources,
    restoreShortRestResources,
    restoreNewTurnResources,
    resetResourceDefaults: resetResourcesOnly,
    adjustResource,
    updateResourceMax,
    consumeForAction,
    spendResource,
  } = useActionResources({
    extraActions,
    onTickConditions: tickConditions,
  });

  const closeSpellbook = useCallback(() => setIsSpellbookOpen(false), []);
  useEscapeKey(isSpellbookOpen, closeSpellbook);

  const {
    spellbookActionsByTab,
    spellbookActionRows,
    activeSpellbookConfig,
    spellbookSectionItems,
  } = useSpellbookData({ activeSpellbookTab, preparedSpellIds });

  const { actionBySection, filteredActionIdsBySection } =
    useActionsCatalog(activeFilter);

  const maximizedSectionId = useMemo(() => {
    const maxIndex = sectionColumns.findIndex(
      (columnCount) => columnCount === TOTAL_SECTION_COLUMNS,
    );

    if (maxIndex === -1) {
      return null;
    }

    const allOtherSectionsCollapsed = sectionColumns.every(
      (columnCount, index) => index === maxIndex || columnCount === 0,
    );

    return allOtherSectionsCollapsed ? SECTION_CONFIG[maxIndex].id : null;
  }, [sectionColumns]);

  const toggleSectionMaximize = (sectionId) => {
    const targetIndex = SECTION_CONFIG.findIndex(
      (section) => section.id === sectionId,
    );

    if (targetIndex === -1) {
      return;
    }

    if (maximizedSectionId === sectionId) {
      resetDividers();
      return;
    }

    setSectionColumns(
      SECTION_CONFIG.map((_, index) =>
        index === targetIndex ? TOTAL_SECTION_COLUMNS : 0,
      ),
    );
  };

  // A long rest also gives back half the Hit Dice and, with food and
  // drink, takes off a level of exhaustion.
  const handleLongRest = () => {
    restoreLongRestResources();
    restoreHealthToFull();
    recoverHitDice();
    if (activeConditions.some((entry) => entry.id === "exhaustion")) {
      adjustConditionLevel("exhaustion", -1);
    }
    restCompanions();
  };

  // What finishing a short rest gives back, for the dialog.
  const shortRestRestores = SINGLE_RESOURCES.filter(
    (resource) =>
      SHORT_REST_RESOURCE_KEYS.includes(resource.key) &&
      (resourceMax[resource.key] ?? 0) > 0,
  ).map((resource) => resource.label);

  const showNotice = (title, message, { kind = null, tone = null } = {}) =>
    setRollToast({
      id: Date.now(),
      title,
      kind,
      command: null,
      entry: null,
      notes: [],
      mode: "normal",
      message,
      tone,
    });

  // Spends a Metamagic option's sorcery points (Twinned Spell: the spell's
  // level). Nothing is spent when there aren't enough.
  const highestSlotLevel = Math.max(
    1,
    ...Object.entries(resourceMax.spellSlots ?? {})
      .filter(([, count]) => count > 0)
      .map(([level]) => Number(level)),
  );
  const handleMetamagic = (option, spellLevel = 0) => {
    const cost = metamagicCost(option, spellLevel);
    const available = resources.sorceryPoints ?? 0;
    const points = (count) => `${count} sorcery point${count === 1 ? "" : "s"}`;

    if (cost > available) {
      showNotice(option.name, `Needs ${points(cost)} — ${available} left.`, {
        kind: "metamagic",
        tone: "warning",
      });
      return;
    }

    spendResource("sorceryPoints", cost);
    showNotice(
      option.name,
      `Spent ${points(cost)} · ${available - cost} left.`,
      { kind: "metamagic" },
    );
  };

  const resetResourceDefaults = () => {
    resetResourcesOnly();
    resetPreparedLimits();
  };

  const handleActionClick = (item, event) => {
    if (!item) {
      return;
    }

    if (item.toggle === "gwm") {
      updateCombatSettings({ gwm: !isGwmActive });
      return;
    }

    if (isActionLockedForPreparation(item, preparedSpellIds)) {
      return;
    }

    if (blockedBy && getActionCost(item).economy) {
      showNotice(
        item.name,
        `Can't act while ${blockedBy}. Remove the condition to act.`,
        { tone: "warning" },
      );
      return;
    }

    const kind = pickRollKind(item, event);
    // Shift-click on an action that also has an attack roll is the
    // follow-up damage roll for an attack already made — and paid for.
    const isFollowUp = kind === "damage" && Boolean(item.rolls?.attack?.trim());
    const critical =
      kind === "damage" &&
      (Boolean(event?.altKey) || pendingCritRef.current === item.id);

    const built = kind
      ? buildActionRoll(item, kind, {
          tokenValues,
          gwm: isGwmActive,
          greatWeaponFighting: combatSettings.greatWeaponFighting,
          mode: combatSettings.rollMode,
          effects: rollEffects,
          critical,
          fightingStyles: sheet.fightingStyles,
          wielding,
        })
      : null;

    let entry = null;
    if (built?.roll && combatSettings.rollLocally) {
      entry = performRoll({
        label: item.name,
        kind,
        roll: built.roll,
        command: built.command,
        notes: built.notes,
      });
    }

    if (kind === "attack") {
      pendingCritRef.current = entry?.outcome === "crit" ? item.id : null;
    } else if (kind === "damage") {
      pendingCritRef.current = null;
    }

    const toast = {
      id: Date.now(),
      title: item.name,
      kind,
      command: built?.command ?? null,
      entry,
      notes: built?.notes ?? [],
      mode: built?.mode ?? "normal",
      copied: true,
    };

    if (
      built?.command &&
      typeof navigator !== "undefined" &&
      navigator.clipboard?.writeText
    ) {
      navigator.clipboard.writeText(built.command).catch(() => {
        setRollToast((current) =>
          current?.id === toast.id ? { ...current, copied: false } : current,
        );
      });
    }

    setRollToast(toast);

    if (isFollowUp) {
      return;
    }

    consumeForAction(item);

    // Throwing the javelin or drinking the potion takes it out of the bag.
    if (inventoryCatalog[item.id] && (inventory.quantities[item.id] ?? 0) > 0) {
      adjustInventoryQuantity(item.id, -1);
    }

    if (item.applies?.condition) {
      applyCondition(item.applies.condition, item.applies.durationTurns);

      const grantedExtraActions =
        CONDITIONS[item.applies.condition]?.effects?.extraActions ?? 0;

      if (grantedExtraActions > 0) {
        setResources((current) => ({
          ...current,
          action: current.action + grantedExtraActions,
        }));
      }
    }
  };

  const renderTilesForSection = (sectionId) => {
    const slots =
      sectionLayouts[sectionId] ?? Array(SECTION_SLOT_COUNT).fill(null);
    const actionById = actionBySection[sectionId] ?? {};
    const visibleActionIds = filteredActionIdsBySection[sectionId] ?? new Set();
    const canDropInSection =
      !draggedAction || draggedAction.sectionId === sectionId;

    return slots.slice(0, SECTION_SLOT_COUNT).map((itemId, index) => {
      const item = itemId ? actionById[itemId] : null;
      const isVisible = item ? visibleActionIds.has(item.id) : false;
      const isDragging =
        draggedAction?.sectionId === sectionId &&
        draggedAction?.slotIndex === index;
      const isDropTarget =
        dropTarget?.sectionId === sectionId && dropTarget?.slotIndex === index;

      if (!item || !isVisible) {
        return (
          <EmptyActionTile
            key={`${sectionId}-empty-${index}`}
            sectionId={sectionId}
            index={index}
            isDropTarget={isDropTarget}
            canDropInSection={canDropInSection}
            onDragOver={handleTileDragOver}
            onDrop={handleTileDrop}
          />
        );
      }

      return (
        <ActionTile
          key={item.id}
          item={item}
          sectionId={sectionId}
          index={index}
          isDragging={isDragging}
          isDropTarget={isDropTarget}
          isGwmActive={isGwmActive}
          quantity={quantityFor(item)}
          preparedSpellIds={preparedSpellIds}
          resources={resources}
          blockedBy={blockedBy}
          canDropInSection={canDropInSection}
          onActionClick={handleActionClick}
          onDragStart={handleTileDragStart}
          onDragEnd={handleTileDragEnd}
          onDragOver={handleTileDragOver}
          onDrop={handleTileDrop}
        />
      );
    });
  };

  const { renderSpellbookIcons, renderMetamagicSpellbookIcons } =
    useSpellbookIconRenderers({
      onDragStart: handleSpellbookDragStart,
      onDragEnd: handleSpellbookDragEnd,
    });

  return (
    <article className="panel actions-panel">
      <header className="panel-header actions-panel-header">
        <h2>Actions / Spells</h2>

        <ActionsLayoutControls
          ref={layoutFileInputRef}
          isSpellbookOpen={isSpellbookOpen}
          onToggleSpellbook={() =>
            setIsSpellbookOpen((currentValue) => !currentValue)
          }
          onImportFile={importLayoutFromJson}
          transferMessage={layoutTransferMessage}
        />

        <RollModeToggle
          mode={combatSettings.rollMode}
          onChange={(rollMode) => updateCombatSettings({ rollMode })}
          effects={rollEffects}
        />

        <RollLogButton />

        <RestControls
          max={effectiveResourceMax}
          onNewTurn={restoreNewTurnResources}
          onShortRest={() => setIsShortRestOpen(true)}
          onLongRest={handleLongRest}
          onUpdateMax={updateResourceMax}
          onResetDefaults={resetResourceDefaults}
          preparedLimitsByClass={preparedLimitsByClass}
          preparedClassLabels={PREPARED_TAB_LABELS_BY_CLASS}
          onUpdatePreparedLimit={updatePreparedLimit}
          onExportLayout={exportLayoutAsJson}
          onImportLayout={triggerLayoutImport}
        />
      </header>

      <div className="actions-menu">
        <ResourceBar
          resources={resources}
          max={effectiveResourceMax}
          onAdjust={adjustResource}
        />

        <div className="actions-menu-top">
          <OptionTabStrip
            className="actions-filter-strip"
            ariaLabel="Action filters"
            tabs={FILTER_TABS}
            activeId={activeFilter}
            onSelect={setActiveFilter}
          />

          <OptionTabStrip
            className="actions-category-tabs"
            ariaLabel="Category focus controls"
            tabs={CATEGORY_TABS}
            activeId={maximizedSectionId}
            onSelect={toggleSectionMaximize}
          />
        </div>

        <div className="actions-menu-body">
          <div
            ref={gridClusterRef}
            className="actions-grid-cluster"
            style={{
              "--actions-col-1": `${sectionColumns[0]}fr`,
              "--actions-col-2": `${sectionColumns[1]}fr`,
              "--actions-col-3": `${sectionColumns[2]}fr`,
            }}
          >
            {SECTION_CONFIG.map((section, index) => (
              <Fragment key={section.id}>
                <div className="actions-grid-section-wrap">
                  {(() => {
                    const visibleColumns = Math.max(sectionColumns[index], 1);
                    const sectionWidthPercent =
                      (TOTAL_SECTION_COLUMNS / visibleColumns) * 100;

                    return (
                      <div
                        className="actions-grid-section"
                        style={{
                          gridTemplateColumns: `repeat(${TOTAL_SECTION_COLUMNS}, minmax(0, 1fr))`,
                          width: `${sectionWidthPercent}%`,
                        }}
                      >
                        {renderTilesForSection(section.id)}
                      </div>
                    );
                  })()}
                </div>
                {index < SECTION_CONFIG.length - 1 && (
                  <button
                    type="button"
                    className={
                      draggedDivider === index
                        ? "actions-section-divider is-dragging"
                        : "actions-section-divider"
                    }
                    role="separator"
                    aria-orientation="vertical"
                    aria-label={`Resize ${section.id} and ${SECTION_CONFIG[index + 1].id} groups`}
                    onDoubleClick={resetDividers}
                    onPointerDown={(event) => startDividerDrag(index, event)}
                  />
                )}
              </Fragment>
            ))}

            {draggedDivider !== null && dragPreviewRatio !== null && (
              <div
                className="actions-drag-preview"
                aria-hidden="true"
                style={{
                  left: `calc(${dragPreviewRatio * 100}% - (var(--actions-divider-size) / 2))`,
                }}
              />
            )}
          </div>

          {hasMetamagic && (
            <>
              <div
                className="actions-metamagic-divider"
                role="separator"
                aria-orientation="vertical"
                aria-hidden="true"
              />

              <MetamagicTray
                options={knownMetamagic}
                sorceryPoints={resources.sorceryPoints ?? 0}
                maxSpellLevel={highestSlotLevel}
                onUse={handleMetamagic}
              />
            </>
          )}
        </div>
      </div>

      {isSpellbookOpen && (
        <Suspense fallback={null}>
          <SpellbookOverlay
            ref={spellbookPopupRef}
            isOpen={isSpellbookOpen}
            spellbookDragState={spellbookDragState}
            spellbookPosition={spellbookPosition}
            activeSpellbookTab={activeSpellbookTab}
            activeSpellbookConfig={activeSpellbookConfig}
            preparedLimitsByClass={preparedLimitsByClass}
            preparedSpellIds={preparedSpellIds}
            spellbookActionsByTab={spellbookActionsByTab}
            spellbookSectionItems={spellbookSectionItems}
            spellbookActionRows={spellbookActionRows}
            resources={resources}
            resourceMax={resourceMax}
            onSelectTab={setActiveSpellbookTab}
            onClose={() => setIsSpellbookOpen(false)}
            onHeaderPointerDown={handleSpellbookHeaderPointerDown}
            togglePreparedSpell={togglePreparedSpell}
            renderSpellbookIcons={renderSpellbookIcons}
            renderMetamagicSpellbookIcons={renderMetamagicSpellbookIcons}
          />
        </Suspense>
      )}

      {isShortRestOpen && (
        <Suspense fallback={null}>
          <ShortRestDialog
            restores={shortRestRestores}
            onFinish={restoreShortRestResources}
            onClose={() => setIsShortRestOpen(false)}
          />
        </Suspense>
      )}

      <RollToast toast={rollToast} />
    </article>
  );
};

export default ActionsPanel;
