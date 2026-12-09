import React, { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';

import { useAuth } from '@/auth';
import { parseMarkdown, type MdBlock, type MdInline, type MdList } from '@/lib/markdown';

import { colors, radius, spacing, typography } from './tokens';

const MONO_FONT = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

/**
 * Whether notes and long text fields render as basic Markdown (API level 31+,
 * `TORQ_MARKDOWN=true`). False while unknown so text stays plain.
 */
export function useMarkdown(): boolean {
  const { instance } = useAuth();
  return instance?.markdown === true;
}

/** Hint text for multiline fields that render as Markdown, or undefined when off. */
export function useMarkdownHint(): string | undefined {
  const { t } = useTranslation();
  return useMarkdown() ? t('common.markdownHint') : undefined;
}

export interface RichTextProps {
  text: string;
  style?: StyleProp<TextStyle>;
  /** Override the instance flag (mainly for tests). */
  markdown?: boolean;
  testID?: string;
}

/**
 * Renders a note or long description. When Markdown is enabled on the server
 * (`instance.markdown === true`), renders the safe torq Markdown subset as
 * native Text/View elements; otherwise renders plain text preserving newlines.
 */
export function RichText({ text, style, markdown: markdownOverride, testID }: RichTextProps) {
  const instanceMarkdown = useMarkdown();
  const enabled = markdownOverride ?? instanceMarkdown;

  const blocks = useMemo(() => (enabled ? parseMarkdown(text) : null), [enabled, text]);

  if (!blocks) {
    return (
      <Text style={[styles.body, style]} testID={testID}>
        {text}
      </Text>
    );
  }

  if (blocks.length === 0) {
    return null;
  }

  return (
    <View style={styles.root} testID={testID}>
      {blocks.map((block, idx) => renderBlock(block, idx, style))}
    </View>
  );
}

function renderBlock(block: MdBlock, key: number, baseStyle?: StyleProp<TextStyle>): ReactNode {
  switch (block.type) {
    case 'paragraph':
      return (
        <Text key={key} style={[styles.body, baseStyle]}>
          {renderInline(block.children)}
        </Text>
      );
    case 'code':
      return (
        <View key={key} style={styles.codeBlock}>
          <Text style={styles.codeBlockText}>{block.text}</Text>
        </View>
      );
    case 'list':
      return renderList(block, key, false, baseStyle);
  }
}

function renderList(
  list: MdList,
  key: number,
  nested: boolean,
  baseStyle?: StyleProp<TextStyle>,
): ReactNode {
  return (
    <View key={key} style={[styles.list, nested && styles.nestedList]}>
      {list.items.map((item, idx) => {
        const marker = list.ordered ? `${list.start + idx}.` : nested ? '◦' : '•';
        return (
          <View key={idx} style={styles.listItem}>
            <Text style={[styles.listMarker, baseStyle]}>{marker}</Text>
            <View style={styles.listItemBody}>
              <Text style={[styles.body, baseStyle]}>{renderInline(item.children)}</Text>
              {item.lists.map((sub, subIdx) => renderList(sub, subIdx, true, baseStyle))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function renderInline(nodes: MdInline[]): ReactNode[] {
  return nodes.map((node, i) => {
    switch (node.type) {
      case 'text':
        return node.text;
      case 'code':
        return (
          <Text key={i} style={styles.codeSpan}>
            {node.text}
          </Text>
        );
      case 'strong':
        return (
          <Text key={i} style={styles.strong}>
            {renderInline(node.children)}
          </Text>
        );
      case 'em':
        return (
          <Text key={i} style={styles.em}>
            {renderInline(node.children)}
          </Text>
        );
      case 'del':
        return (
          <Text key={i} style={styles.del}>
            {renderInline(node.children)}
          </Text>
        );
    }
  });
}

const styles = StyleSheet.create({
  root: {
    gap: spacing.sm,
  },
  body: {
    ...typography.body,
    color: colors.text,
  },
  strong: {
    fontWeight: '700',
  },
  em: {
    fontStyle: 'italic',
  },
  del: {
    textDecorationLine: 'line-through',
  },
  codeSpan: {
    fontFamily: MONO_FONT,
    backgroundColor: colors.surfaceElevated,
    color: colors.text,
    fontSize: 14,
  },
  codeBlock: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: radius.sm,
    padding: spacing.sm,
  },
  codeBlockText: {
    fontFamily: MONO_FONT,
    fontSize: 13,
    lineHeight: 19,
    color: colors.text,
  },
  list: {
    gap: spacing.xs,
  },
  nestedList: {
    marginTop: spacing.xs,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingLeft: spacing.xs,
  },
  listMarker: {
    ...typography.body,
    color: colors.textSecondary,
    minWidth: 18,
  },
  listItemBody: {
    flex: 1,
    gap: spacing.xs,
  },
});
