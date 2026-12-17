import type { JSONContent, TextSerializer } from '@tiptap/core';

import { Plugin } from '@tiptap/pm/state';
import StarterKit from '@tiptap/starter-kit';
import { varAlpha } from 'src/theme/styles';
import { Node, getText, Extension, nodeInputRule } from '@tiptap/core';
import { useEditor, EditorContent } from '@tiptap/react';
import { useId, useRef, useEffect, forwardRef, useImperativeHandle } from 'react';
import { FormLabel, FormControl } from '@mui/material';
import { StyledRoot } from 'src/components/editor/styles';
import Placeholder from '@tiptap/extension-placeholder';
import { editorClasses } from 'src/components/editor/classes';

import {
  fields,
  fieldNames,
  fieldPattern,
  formatToken,
  isFormatField,
} from './announcementFormatTemplate';

import type { FormatField } from './announcementFormatTemplate';

const formatFieldNode = 'announcementField';
const tokenAttribute = 'data-announcement-field';
const textSerializers: Record<string, TextSerializer> = {
  [formatFieldNode]: ({ node }) => node.attrs.source ?? '',
  hardBreak: () => '\n',
};

function fieldNode(field: FormatField, source = formatToken(field)): JSONContent {
  return { type: formatFieldNode, attrs: { field, source } };
}

function inlineNodes(text: string): JSONContent[] {
  const nodes: JSONContent[] = [];
  let position = 0;
  for (const match of text.matchAll(fieldPattern)) {
    const [source, field] = match;
    if (!isFormatField(field) || match.index === undefined) continue;
    if (match.index > position)
      nodes.push({ type: 'text', text: text.slice(position, match.index) });
    nodes.push(fieldNode(field, source));
    position = match.index + source.length;
  }
  if (position < text.length) nodes.push({ type: 'text', text: text.slice(position) });
  return nodes;
}

function paragraphs(text: string): JSONContent[] {
  return text.split(/\r\n?|\n/).map((line) => ({ type: 'paragraph', content: inlineNodes(line) }));
}

const AnnouncementField = Node.create({
  addOptions: () => ({ labels: fields }),
  name: formatFieldNode,
  group: 'inline',
  inline: true,
  atom: true,
  addAttributes: () => ({
    field: { default: null, rendered: false },
    source: { default: null, rendered: false },
  }),
  parseHTML: () => [
    {
      tag: `span[${tokenAttribute}]`,
      getAttrs: (element) => {
        const field = element.getAttribute(tokenAttribute) ?? '';
        return isFormatField(field) ? { field, source: formatToken(field) } : false;
      },
    },
  ],
  renderHTML({ node }) {
    const field = node.attrs.field as FormatField;
    return ['span', { [tokenAttribute]: field, contenteditable: 'false' }, this.options.labels[field]];
  },
  renderText: ({ node }) => node.attrs.source,
  addInputRules() {
    return [
      nodeInputRule({
        find: new RegExp(`\\{\\{\\s*(?:${fieldNames.join('|')})\\s*\\}\\}$`),
        type: this.type,
        getAttributes: (match) => ({ field: match[0].slice(2, -2).trim(), source: match[0] }),
      }),
    ];
  },
});

function templateEditing(multiline: boolean) {
  const maxLength = multiline ? 12000 : 256;
  return Extension.create({
    name: 'announcementFormatEditing',
    addProseMirrorPlugins() {
      const { editor } = this;
      return [
        new Plugin({
          props: {
            handleDOMEvents: {
              paste: (_, event) => {
                if (!editor.isEditable || !event.clipboardData) return false;
                event.preventDefault();
                const text = event.clipboardData.getData('text/plain');
                if (text) {
                  const pasted = multiline ? text : text.replace(/[\r\n]+/g, ' ');
                  editor.commands.insertContent(
                    /[\r\n]/.test(pasted) ? paragraphs(pasted) : inlineNodes(pasted)
                  );
                }
                return true;
              },
            },
          },
          filterTransaction(transaction, { doc }) {
            if (!transaction.docChanged || transaction.getMeta('announcementFormatSync'))
              return true;
            const next = transaction.doc;
            if (!multiline && next.childCount > Math.max(1, doc.childCount)) return false;
            const textLength = (content: typeof doc) =>
              getText(content, { blockSeparator: '\n', textSerializers }).length;
            const nextLength = textLength(next);
            return nextLength <= maxLength || nextLength <= textLength(doc);
          },
        }),
      ];
    },
  });
}

const plainTextKit = StarterKit.configure({
  blockquote: false,
  bold: false,
  bulletList: false,
  code: false,
  codeBlock: false,
  heading: false,
  horizontalRule: false,
  italic: false,
  link: false,
  listItem: false,
  listKeymap: false,
  orderedList: false,
  strike: false,
  underline: false,
});

export interface ChannelFormatEditorHandle {
  insertField: (field: FormatField) => void;
}

interface ChannelFormatEditorProps {
  labels?: Record<FormatField, string>;
  label: string;
  value: string;
  onChange: (value: string) => void;
  onFocus: () => void;
  multiline?: boolean;
  disabled?: boolean;
}

export const ChannelFormatEditor = forwardRef<ChannelFormatEditorHandle, ChannelFormatEditorProps>(
  function ChannelFormatEditor(
    { label, value, onChange, onFocus, multiline = false, disabled, labels = fields },
    ref
  ) {
    const labelId = useId();
    const hasFocused = useRef(false);
    const editor = useEditor({
      immediatelyRender: false,
      shouldRerenderOnTransaction: false,
      content: { type: 'doc', content: paragraphs(value) },
      editable: !disabled,
      extensions: [
        plainTextKit,
        AnnouncementField.configure({ labels }),
        templateEditing(multiline),
        Placeholder.configure({
          placeholder: multiline ? 'Write a message' : 'Write a title',
          emptyEditorClass: editorClasses.content.placeholder,
        }),
      ],
      editorProps: {
        attributes: {
          role: 'textbox',
          'aria-labelledby': labelId,
          'aria-multiline': String(multiline),
          'aria-readonly': String(Boolean(disabled)),
        },
        handleKeyDown: (_, event) => !multiline && event.key === 'Enter' && !event.isComposing,
        clipboardTextSerializer: (slice) =>
          slice.content.textBetween(0, slice.content.size, '\n', (node) =>
            node.type.name === 'hardBreak' ? '\n' : (node.attrs.source ?? '')
          ),
      },
      onFocus: () => {
        hasFocused.current = true;
        onFocus();
      },
      onUpdate: ({ editor: current }) => onChange(current.getText({ blockSeparator: '\n' })),
    });

    useEffect(() => {
      if (!editor) return;
      editor.setEditable(!disabled, false);
      editor.view.dom.setAttribute('aria-readonly', String(Boolean(disabled)));
    }, [disabled, editor]);

    useEffect(() => {
      if (!editor || editor.getText({ blockSeparator: '\n' }) === value) return;
      editor
        .chain()
        .setMeta('announcementFormatSync', true)
        .setMeta('addToHistory', false)
        .setContent({ type: 'doc', content: paragraphs(value) }, { emitUpdate: false })
        .run();
    }, [editor, value]);

    useImperativeHandle(
      ref,
      () => ({
        insertField(field) {
          if (!editor?.isEditable) return;
          editor
            .chain()
            .focus(hasFocused.current ? undefined : 'end')
            .insertContent(fieldNode(field))
            .run();
        },
      }),
      [editor]
    );

    return (
      <FormControl fullWidth size="small" disabled={disabled}>
        <FormLabel id={labelId} sx={{ mb: 0.75, typography: 'subtitle2' }}>
          {label}
        </FormLabel>
        <StyledRoot
          disabled={disabled}
          sx={(theme) => ({
            minHeight: 0,
            bgcolor: 'background.paper',
            '&:focus-within': {
              borderColor: multiline ? 'text.secondary' : 'primary.main',
              boxShadow: `0 0 0 1px ${multiline ? theme.vars.palette.text.secondary : theme.vars.palette.primary.main}`,
            },
            '& .tiptap': {
              ...theme.typography.body2,
              minHeight: multiline ? 136 : 36,
              maxHeight: multiline ? 280 : 110,
              overflowY: 'auto',
              overflowWrap: 'anywhere',
              px: 1.25,
              py: 0.75,
              cursor: 'text',
              outline: 0,
              whiteSpace: 'pre-wrap',
              '& > p': { m: 0, minHeight: '1.7em', lineHeight: 1.7 },
              [`& [${tokenAttribute}]`]: {
                display: 'inline-block',
                maxWidth: '100%',
                px: 0.75,
                borderRadius: 0.75,
                border: '1px solid',
                borderColor: varAlpha(theme.vars.palette.primary.mainChannel, 0.24),
                bgcolor: varAlpha(theme.vars.palette.primary.mainChannel, 0.12),
                color: 'primary.dark',
                fontSize: theme.typography.caption.fontSize,
                fontWeight: theme.typography.fontWeightSemiBold,
                lineHeight: 1.55,
                '&::before': { content: '"{}"', mr: 0.5, fontFamily: 'monospace' },
                '&.ProseMirror-selectednode': {
                  outline: `2px solid ${theme.vars.palette.primary.main}`,
                },
                ...theme.applyStyles('dark', { color: 'primary.light' }),
              },
              [`& [${tokenAttribute}="recipient_name"]`]: {
                borderColor: varAlpha(theme.vars.palette.secondary.mainChannel, 0.24),
                bgcolor: varAlpha(theme.vars.palette.secondary.mainChannel, 0.12),
                color: 'secondary.dark',
                ...theme.applyStyles('dark', { color: 'secondary.light' }),
              },
            },
          })}
        >
          <EditorContent editor={editor} />
        </StyledRoot>
      </FormControl>
    );
  }
);
