import type { TFunction } from 'i18next';

import type { components } from '@/api/schema';
import {
  formatToolSize,
  parseToolSize,
  toolSizeInput,
  toolSizeUnitFor,
  type ToolSizeFormat,
  type ToolSizeUnit,
} from '@/lib/units';
import type { BadgeTone } from '@/theme';

export const TOOLS_MIN_API_VERSION = 36;

export type Tool = components['schemas']['Tool'];
export type ToolSummary = components['schemas']['ToolSummary'];
export type ToolInput = components['schemas']['ToolInput'];
export type ToolPlace = components['schemas']['ToolPlace'];
export type ToolRepair = components['schemas']['ToolRepair'];
export type ToolStorage = components['schemas']['ToolStorage'];
export type ToolLocation = components['schemas']['ToolLocation'];
export type ToolLocationTree = components['schemas']['ToolLocationTree'];
export type ToolUnit = components['schemas']['ToolUnit'];
export type ToolUnitWithCompartments = components['schemas']['ToolUnitWithCompartments'];
export type ToolCompartment = components['schemas']['ToolCompartment'];

export const TOOL_STATUSES = ['available', 'lent', 'borrowed', 'missing'] as const;
export type ToolStatus = (typeof TOOL_STATUSES)[number];

export const TOOL_POWER_SOURCES = [
  '',
  'manual',
  'battery',
  'corded',
  'air',
  'hydraulic',
] as const;

export const TOOL_STANDARDS = ['', 'metric', 'sae'] as const;

export const TOOL_UNIT_KINDS = ['toolbox', 'cabinet', 'shelving', 'wall', 'other'] as const;
export const TOOL_COMPARTMENT_KINDS = ['drawer', 'shelf', 'bin', 'other'] as const;

export function toolStatusLabel(status: string, t: TFunction): string {
  switch (status) {
    case 'available':
      return t('tools.statuses.available');
    case 'lent':
      return t('tools.statuses.lent');
    case 'borrowed':
      return t('tools.statuses.borrowed');
    case 'missing':
      return t('tools.statuses.missing');
    default:
      return status;
  }
}

export function toolStatusTone(status: string): BadgeTone {
  switch (status) {
    case 'available':
      return 'success';
    case 'lent':
      return 'info';
    case 'borrowed':
      return 'warning';
    case 'missing':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function unitKindLabel(kind: string, t: TFunction): string {
  switch (kind) {
    case 'toolbox':
      return t('tools.unitKinds.toolbox');
    case 'cabinet':
      return t('tools.unitKinds.cabinet');
    case 'shelving':
      return t('tools.unitKinds.shelving');
    case 'wall':
      return t('tools.unitKinds.wall');
    case 'other':
      return t('tools.unitKinds.other');
    default:
      return kind;
  }
}

export function compartmentKindLabel(kind: string, t: TFunction): string {
  switch (kind) {
    case 'drawer':
      return t('tools.compartmentKinds.drawer');
    case 'shelf':
      return t('tools.compartmentKinds.shelf');
    case 'bin':
      return t('tools.compartmentKinds.bin');
    case 'other':
      return t('tools.compartmentKinds.other');
    default:
      return kind;
  }
}

export function powerSourceLabel(powerSource: string, t: TFunction): string {
  switch (powerSource) {
    case '':
      return t('tools.powerSources.none');
    case 'manual':
      return t('tools.powerSources.manual');
    case 'battery':
      return t('tools.powerSources.battery');
    case 'corded':
      return t('tools.powerSources.corded');
    case 'air':
      return t('tools.powerSources.air');
    case 'hydraulic':
      return t('tools.powerSources.hydraulic');
    default:
      return powerSource;
  }
}

export function standardLabel(standard: string, t: TFunction): string {
  switch (standard) {
    case '':
      return t('tools.standards.none');
    case 'metric':
      return t('tools.standards.metric');
    case 'sae':
      return t('tools.standards.sae');
    default:
      return standard;
  }
}

/** Formats a resolved ToolPlace as "Location › Unit › Compartment" (or fallback when unstored). */
export function formatToolPlace(place: ToolPlace | null | undefined, notStoredLabel: string): string {
  if (!place) return notStoredLabel;
  const parts = [place.location?.name, place.unit?.name, place.compartment?.name].filter(
    (s): s is string => Boolean(s),
  );
  return parts.length > 0 ? parts.join(' › ') : notStoredLabel;
}

/**
 * Formats a tool's status summary with person/date when lent or borrowed,
 * e.g. "Lent to Tom · since 2026-12-01".
 */
export function formatToolStatusDetail(
  tool: Pick<Tool, 'status' | 'status_person'> & { status_date?: string | null },
  t: TFunction,
  formatDate?: (iso: string) => string,
): string {
  let base: string;
  if (tool.status === 'lent' && tool.status_person) {
    base = t('tools.status.lentTo', { person: tool.status_person });
  } else if (tool.status === 'borrowed' && tool.status_person) {
    base = t('tools.status.borrowedFrom', { person: tool.status_person });
  } else {
    base = toolStatusLabel(tool.status, t);
  }
  if (tool.status_date && (tool.status === 'lent' || tool.status === 'borrowed')) {
    const dateLabel = formatDate ? formatDate(tool.status_date) : tool.status_date;
    return `${base} · ${t('tools.status.since', { date: dateLabel })}`;
  }
  return base;
}

/**
 * Initial state for a tool size input so an untouched converted size saves
 * back its exact stored `size_mm` without rounding drift.
 */
export interface ToolSizeFieldState {
  text: string;
  unit: ToolSizeUnit;
  value: number | null;
}

export function makeToolSizeField(
  sizeMm: number | null | undefined,
  standard: string,
  decimalSeparator: '.' | ',' = '.',
): ToolSizeFieldState {
  const value = sizeMm ?? null;
  const unit = toolSizeUnitFor(value, standard);
  return {
    text: toolSizeInput(value, unit, decimalSeparator),
    unit,
    value,
  };
}

export function readToolSizeField(
  rawText: string,
  unit: ToolSizeUnit,
  initial: ToolSizeFieldState,
): number | null | undefined {
  if (rawText.trim() === initial.text.trim() && unit === initial.unit) {
    return initial.value;
  }
  return parseToolSize(rawText, unit);
}

/** Safe wrapper for formatting a tool's size_mm or returning null when unset. */
export function formatToolSizeOrNull(
  sizeMm: number | null | undefined,
  standard: string,
  fmt: ToolSizeFormat,
): string | null {
  if (sizeMm === null || sizeMm === undefined) return null;
  return formatToolSize(sizeMm, standard, fmt);
}

/**
 * Encoded storage placement key for the tool form picker:
 * - "none" -> unstored
 * - "unit:<id>" -> directly on a unit
 * - "compartment:<id>" -> inside a compartment
 */
export type PlacementKey = 'none' | `unit:${number}` | `compartment:${number}`;

export function encodePlacement(
  unitId: number | null | undefined,
  compartmentId: number | null | undefined,
): PlacementKey {
  if (compartmentId != null) return `compartment:${compartmentId}`;
  if (unitId != null) return `unit:${unitId}`;
  return 'none';
}

export function decodePlacement(key: PlacementKey): {
  unit_id: number | null;
  compartment_id: number | null;
} {
  if (key.startsWith('compartment:')) {
    const id = Number(key.slice('compartment:'.length));
    if (Number.isSafeInteger(id) && id > 0) {
      return { unit_id: null, compartment_id: id };
    }
  }
  if (key.startsWith('unit:')) {
    const id = Number(key.slice('unit:'.length));
    if (Number.isSafeInteger(id) && id > 0) {
      return { unit_id: id, compartment_id: null };
    }
  }
  return { unit_id: null, compartment_id: null };
}

export interface PlacementOption {
  value: PlacementKey;
  label: string;
}

/** Flattens the storage tree into select options for placing a tool. */
export function buildPlacementOptions(
  storage: ToolStorage | undefined,
  t: TFunction,
): PlacementOption[] {
  const options: PlacementOption[] = [
    { value: 'none', label: t('tools.fields.notStored') },
  ];
  if (!storage) return options;
  for (const loc of storage.locations) {
    for (const unit of loc.units) {
      options.push({
        value: `unit:${unit.id}`,
        label: `${loc.name} › ${unit.name} (${t('tools.fields.onUnit')})`,
      });
      for (const comp of unit.compartments) {
        options.push({
          value: `compartment:${comp.id}`,
          label: `${loc.name} › ${unit.name} › ${comp.name}`,
        });
      }
    }
  }
  return options;
}

/** Moves an element in an array one position up (-1) or down (+1). */
export function moveItem<T>(items: readonly T[], index: number, delta: -1 | 1): T[] {
  const nextIndex = index + delta;
  if (index < 0 || index >= items.length || nextIndex < 0 || nextIndex >= items.length) {
    return [...items];
  }
  const copy = [...items];
  const [moved] = copy.splice(index, 1);
  if (moved !== undefined) {
    copy.splice(nextIndex, 0, moved);
  }
  return copy;
}

/**
 * Finds the first unoccupied (col, row) 0-based cell in a unit's grid,
 * scanning row by row from top-left. Returns null if the grid is full.
 */
export function findFirstFreeCell(
  columns: number,
  rows: number,
  compartments: readonly ToolCompartment[],
): { col: number; row: number } | null {
  const occupied = new Set<string>();
  for (const c of compartments) {
    for (let r = c.row; r < c.row + c.row_span; r++) {
      for (let col = c.col; col < c.col + c.col_span; col++) {
        occupied.add(`${col}:${r}`);
      }
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < columns; col++) {
      if (!occupied.has(`${col}:${r}`)) {
        return { col, row: r };
      }
    }
  }
  return null;
}

/**
 * Builds a lookup map of grid cells for rendering a unit's grid.
 * Each cell is either the origin of a compartment, covered by a spanning compartment, or empty.
 */
export type GridCellState =
  | { kind: 'compartment'; compartment: ToolCompartment }
  | { kind: 'covered'; compartment: ToolCompartment }
  | { kind: 'empty'; col: number; row: number };

export function buildUnitGrid(
  columns: number,
  rows: number,
  compartments: readonly ToolCompartment[],
): GridCellState[][] {
  const grid: GridCellState[][] = [];
  for (let r = 0; r < rows; r++) {
    const rowCells: GridCellState[] = [];
    for (let c = 0; c < columns; c++) {
      rowCells.push({ kind: 'empty', col: c, row: r });
    }
    grid.push(rowCells);
  }

  for (const comp of compartments) {
    for (let r = comp.row; r < comp.row + comp.row_span; r++) {
      for (let c = comp.col; c < comp.col + comp.col_span; c++) {
        const rowArr = grid[r];
        if (!rowArr || c < 0 || c >= columns) continue;
        rowArr[c] =
          r === comp.row && c === comp.col
            ? { kind: 'compartment', compartment: comp }
            : { kind: 'covered', compartment: comp };
      }
    }
  }
  return grid;
}
