import { parseInline, parseMarkdown } from './markdown';

describe('markdown parser', () => {
  it('parses bold, italic, strikethrough, and inline code', () => {
    expect(parseInline('**bold** *italic* _em_ ~~old~~ `P0300`')).toEqual([
      { type: 'strong', children: [{ type: 'text', text: 'bold' }] },
      { type: 'text', text: ' ' },
      { type: 'em', children: [{ type: 'text', text: 'italic' }] },
      { type: 'text', text: ' ' },
      { type: 'em', children: [{ type: 'text', text: 'em' }] },
      { type: 'text', text: ' ' },
      { type: 'del', children: [{ type: 'text', text: 'old' }] },
      { type: 'text', text: ' ' },
      { type: 'code', text: 'P0300' },
    ]);
  });

  it('keeps snake_case, raw HTML, links, and images as literal text', () => {
    expect(parseInline('oil_filter_part <script>alert(1)</script> [link](https://example.com)')).toEqual([
      {
        type: 'text',
        text: 'oil_filter_part <script>alert(1)</script> [link](https://example.com)',
      },
    ]);
  });

  it('supports backslash escapes and leaves unmatched delimiters literal', () => {
    expect(parseInline('\\*literal\\* and *unclosed')).toEqual([
      { type: 'text', text: '*literal* and *unclosed' },
    ]);
  });

  it('parses bulleted, numbered, and nested lists', () => {
    const blocks = parseMarkdown('- Drain oil\n  - Replace crush washer\n- Fill 4.5 L\n\n1. Warm up\n2. Check level');
    expect(blocks).toHaveLength(2);
    expect(blocks[0]).toMatchObject({
      type: 'list',
      ordered: false,
      items: [
        {
          children: [{ type: 'text', text: 'Drain oil' }],
          lists: [
            {
              type: 'list',
              ordered: false,
              items: [{ children: [{ type: 'text', text: 'Replace crush washer' }], lists: [] }],
            },
          ],
        },
        { children: [{ type: 'text', text: 'Fill 4.5 L' }], lists: [] },
      ],
    });
    expect(blocks[1]).toMatchObject({
      type: 'list',
      ordered: true,
      start: 1,
    });
  });

  it('parses fenced code blocks without interpreting inline syntax inside', () => {
    const blocks = parseMarkdown('Torque:\n```\n**not bold** 25 Nm\n```');
    expect(blocks).toEqual([
      { type: 'paragraph', children: [{ type: 'text', text: 'Torque:' }] },
      { type: 'code', text: '**not bold** 25 Nm' },
    ]);
  });
});
