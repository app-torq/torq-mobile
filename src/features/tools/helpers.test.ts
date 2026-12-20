import i18n from '@/i18n';
import {
  formatToolSize,
  parseToolSize,
  toolSizeInput,
  toolSizeUnitFor,
  toolSizeUnits,
  type ToolSizeFormat,
} from '@/lib/units';

import {
  buildPlacementOptions,
  buildUnitGrid,
  decodePlacement,
  encodePlacement,
  findFirstFreeCell,
  formatToolPlace,
  makeToolSizeField,
  moveItem,
  readToolSizeField,
  type ToolCompartment,
  type ToolStorage,
} from './helpers';

const pointFmt: ToolSizeFormat = {
  number: (n, opts) => {
    const min = opts?.decimals ?? 0;
    const max = opts?.maxDecimals ?? opts?.decimals ?? 0;
    return new Intl.NumberFormat('en-US', {
      minimumFractionDigits: min,
      maximumFractionDigits: Math.max(min, max),
    }).format(n);
  },
  unit: (u) => u,
};

describe('tool size unit helpers', () => {
  it('formats SAE sizes as fractions, decimal inches, and whole feet', () => {
    expect(formatToolSize(9.525, 'sae', pointFmt)).toBe('3/8″');
    expect(formatToolSize(12.7, 'sae', pointFmt)).toBe('1/2″');
    expect(formatToolSize(31.75, 'sae', pointFmt)).toBe('1 1/4″');
    expect(formatToolSize(10, 'sae', pointFmt)).toBe('0.39″');
    expect(formatToolSize(609.6, 'sae', pointFmt)).toBe('2 ft');
  });

  it('formats metric and unset standards in mm and m', () => {
    expect(formatToolSize(10, 'metric', pointFmt)).toBe('10 mm');
    expect(formatToolSize(12.5, '', pointFmt)).toBe('12.5 mm');
    expect(formatToolSize(1500, 'metric', pointFmt)).toBe('1.5 m');
  });

  it('parses metric decimals and SAE fractions into mm', () => {
    expect(parseToolSize('10', 'mm')).toBe(10);
    expect(parseToolSize('1,5', 'cm')).toBe(15);
    expect(parseToolSize('3/8', 'in')).toBe(9.525);
    expect(parseToolSize('1 1/4"', 'in')).toBe(31.75);
    expect(parseToolSize('2', 'ft')).toBe(609.6);
    expect(parseToolSize('', 'mm')).toBeNull();
    expect(parseToolSize('0', 'mm')).toBeUndefined();
    expect(parseToolSize('abc', 'mm')).toBeUndefined();
  });

  it('preserves untouched stored size_mm without rounding drift', () => {
    const field = makeToolSizeField(9.5251, 'sae');
    expect(field.unit).toBe('in');
    expect(field.text).toBe('3/8');
    expect(readToolSizeField('3/8', 'in', field)).toBe(9.5251);
    expect(readToolSizeField('1/2', 'in', field)).toBe(12.7);
  });

  it('picks appropriate units for standards', () => {
    expect(toolSizeUnits('sae')).toEqual(['in', 'ft']);
    expect(toolSizeUnits('metric')).toEqual(['mm', 'cm', 'm']);
    expect(toolSizeUnitFor(9.525, 'sae')).toBe('in');
    expect(toolSizeUnitFor(304.8, 'sae')).toBe('ft');
    expect(toolSizeUnitFor(2000, 'metric')).toBe('m');
    expect(toolSizeInput(9.525, 'in')).toBe('3/8');
  });
});

describe('tool storage helpers', () => {
  it('formats resolved places and fallback', () => {
    expect(
      formatToolPlace(
        {
          location: { id: 1, name: 'Garage' },
          unit: { id: 2, kind: 'toolbox', name: 'Red chest' },
          compartment: { id: 3, kind: 'drawer', name: 'Top drawer' },
        },
        'Not stored',
      ),
    ).toBe('Garage › Red chest › Top drawer');

    expect(
      formatToolPlace(
        {
          location: { id: 1, name: 'Garage' },
          unit: { id: 2, kind: 'wall', name: 'Pegboard' },
          compartment: null,
        },
        'Not stored',
      ),
    ).toBe('Garage › Pegboard');

    expect(
      formatToolPlace({ location: null, unit: null, compartment: null }, 'Not stored'),
    ).toBe('Not stored');
  });

  it('encodes and decodes storage placements', () => {
    expect(encodePlacement(null, null)).toBe('none');
    expect(encodePlacement(7, null)).toBe('unit:7');
    expect(encodePlacement(null, 12)).toBe('compartment:12');

    expect(decodePlacement('none')).toEqual({ unit_id: null, compartment_id: null });
    expect(decodePlacement('unit:7')).toEqual({ unit_id: 7, compartment_id: null });
    expect(decodePlacement('compartment:12')).toEqual({ unit_id: null, compartment_id: 12 });
  });

  it('builds flat placement options from storage tree', () => {
    const storage: ToolStorage = {
      unstored_count: 1,
      locations: [
        {
          id: 1,
          name: 'Garage',
          notes: '',
          position: 0,
          unit_count: 1,
          tool_count: 2,
          created_at: '',
          updated_at: '',
          units: [
            {
              id: 10,
              location_id: 1,
              kind: 'toolbox',
              name: 'Chest',
              notes: '',
              columns: 2,
              rows: 2,
              position: 0,
              compartment_count: 1,
              tool_count: 2,
              created_at: '',
              updated_at: '',
              compartments: [
                {
                  id: 100,
                  unit_id: 10,
                  kind: 'drawer',
                  name: 'Sockets',
                  notes: '',
                  col: 0,
                  row: 0,
                  col_span: 2,
                  row_span: 1,
                  tool_count: 2,
                  created_at: '',
                  updated_at: '',
                },
              ],
            },
          ],
        },
      ],
    };

    const opts = buildPlacementOptions(storage, i18n.t.bind(i18n));
    expect(opts.map((o) => o.value)).toEqual(['none', 'unit:10', 'compartment:100']);
  });

  it('moves items up and down safely', () => {
    expect(moveItem([1, 2, 3], 1, -1)).toEqual([2, 1, 3]);
    expect(moveItem([1, 2, 3], 1, 1)).toEqual([1, 3, 2]);
    expect(moveItem([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
    expect(moveItem([1, 2, 3], 2, 1)).toEqual([1, 2, 3]);
  });

  it('computes grid occupancy and first free cell', () => {
    const comps: ToolCompartment[] = [
      {
        id: 1,
        unit_id: 10,
        kind: 'drawer',
        name: 'Top',
        notes: '',
        col: 0,
        row: 0,
        col_span: 2,
        row_span: 1,
        tool_count: 1,
        created_at: '',
        updated_at: '',
      },
    ];
    expect(findFirstFreeCell(2, 2, comps)).toEqual({ col: 0, row: 1 });
    const grid = buildUnitGrid(2, 2, comps);
    expect(grid[0]?.[0]?.kind).toBe('compartment');
    expect(grid[0]?.[1]?.kind).toBe('covered');
    expect(grid[1]?.[0]?.kind).toBe('empty');
  });
});
