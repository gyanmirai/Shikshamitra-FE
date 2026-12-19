import type { KeyboardEvent as ReactKeyboardEvent } from 'react';

import { Plugin } from '@tiptap/pm/state';
import { varAlpha } from 'src/theme/styles';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import { useEditor, EditorContent } from '@tiptap/react';
import { StyledRoot } from 'src/components/editor/styles';
import { editorClasses } from 'src/components/editor/classes';
import { FormLabel, Typography, FormControl } from '@mui/material';
import { useId, useRef, useMemo, useState, useEffect } from 'react';
import {
  Node,
  getText,
  Extension,
  type Editor,
  nodeInputRule,
  type JSONContent,
  type TextSerializer,
} from '@tiptap/core';

import { AnnouncementFieldSuggestions } from './AnnouncementFieldSuggestions';
import {
  fields,
  fieldNames,
  formatToken,
  fieldPattern,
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
  Array.from(text.matchAll(fieldPattern)).forEach((match) => {
    const source = match[0];
    const field = match[1];
    if (!isFormatField(field) || match.index === undefined) return;
    if (match.index > position)
      nodes.push({ type: 'text', text: text.slice(position, match.index) });
    nodes.push(fieldNode(field, source));
    position = match.index + source.length;
  });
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
    return [
      'span',
      { [tokenAttribute]: field, contenteditable: 'false' },
      this.options.labels[field],
    ];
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

interface ChannelFormatEditorProps {
  labels?: Record<FormatField, string>;
  availableFields?: FormatField[];
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  disabled?: boolean;
}

export function ChannelFormatEditor({
  label,
  value,
  onChange,
  multiline = false,
  disabled,
  labels = fields,
  availableFields = fieldNames,
}: ChannelFormatEditorProps) {
  const labelId = useId();
  const listId = useId();
  const mentionRef = useRef<{ from: number; to: number; query: string } | null>(null);
  const [mention, setMention] = useState<{ from: number; to: number; query: string } | null>(null);
  const [search, setSearch] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const matches = useMemo(() => {
    const terms = search
      .trim()
      .toLocaleLowerCase()
      .replace(/[_-]/g, ' ')
      .replace(/\bmsg\b/g, 'message')
      .split(/\s+/)
      .filter(Boolean);
    return availableFields
      .map((key) => ({ key, label: labels[key] }))
      .filter(({ key, label: fieldLabel }) => {
        const searchable = `${key.replace(/_/g, ' ')} ${fieldLabel}`.toLocaleLowerCase();
        return terms.every((term) => searchable.includes(term));
      });
  }, [availableFields, labels, search]);
  const matchesRef = useRef(matches);
  const activeIndexRef = useRef(activeIndex);
  const editorViewRef = useRef<Editor['view'] | null>(null);
  matchesRef.current = matches;
  activeIndexRef.current = activeIndex;

  const updateMention = (current: Editor) => {
    const { selection, doc } = current.state;
    if (!selection.empty) {
      mentionRef.current = null;
      setMention(null);
      return;
    }
    const before = doc.textBetween(0, selection.from, '\n', (node) => node.attrs.source ?? '');
    const match = /@([^@\n]*)$/u.exec(before);
    const next = match
      ? { from: selection.from - match[0].length, to: selection.from, query: match[1] }
      : null;
    mentionRef.current = next;
    setMention(next);
    setSearch(next?.query ?? '');
    setActiveIndex(0);
  };

  const commitMention = (field: FormatField) => {
    const view = editorViewRef.current;
    const active = mentionRef.current;
    if (!view || !active || disabled) return;
    const node = view.state.schema.nodes[formatFieldNode].create({
      field,
      source: formatToken(field),
    });
    view.dispatch(view.state.tr.replaceWith(active.from, active.to, node));
    view.focus();
    mentionRef.current = null;
    setMention(null);
    setSearch('');
  };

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
      handleKeyDown: (view, event) => {
        const active = mentionRef.current;
        const options = matchesRef.current;
        if (active && !event.isComposing) {
          if (event.key === 'Escape') {
            event.preventDefault();
            mentionRef.current = null;
            setMention(null);
            return true;
          }
          if (options.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
            event.preventDefault();
            const step = event.key === 'ArrowDown' ? 1 : -1;
            setActiveIndex((current) => (current + step + options.length) % options.length);
            return true;
          }
          if (options.length && event.key === 'Enter') {
            event.preventDefault();
            const field = options[Math.min(activeIndexRef.current, options.length - 1)].key;
            const node = view.state.schema.nodes[formatFieldNode].create({
              field,
              source: formatToken(field),
            });
            view.dispatch(view.state.tr.replaceWith(active.from, active.to, node));
            view.focus();
            mentionRef.current = null;
            setMention(null);
            setSearch('');
            return true;
          }
        }
        return !multiline && event.key === 'Enter' && !event.isComposing;
      },
      clipboardTextSerializer: (slice) =>
        slice.content.textBetween(0, slice.content.size, '\n', (node) =>
          node.type.name === 'hardBreak' ? '\n' : (node.attrs.source ?? '')
        ),
    },
    onUpdate: ({ editor: current }) => {
      onChange(current.getText({ blockSeparator: '\n' }));
      updateMention(current);
    },
    onSelectionUpdate: ({ editor: current }) => updateMention(current),
  });

  editorViewRef.current = editor?.view ?? null;

  useEffect(() => {
    if (!editor) return;
    const { dom } = editor.view;
    if (mention) {
      dom.setAttribute('aria-autocomplete', 'list');
      dom.setAttribute('aria-controls', listId);
      dom.setAttribute('aria-expanded', 'true');
      if (matches.length) dom.setAttribute('aria-activedescendant', `${listId}-${activeIndex}`);
      else dom.removeAttribute('aria-activedescendant');
    } else {
      dom.removeAttribute('aria-autocomplete');
      dom.removeAttribute('aria-controls');
      dom.removeAttribute('aria-expanded');
      dom.removeAttribute('aria-activedescendant');
    }
  }, [activeIndex, editor, listId, matches.length, mention]);

  useEffect(() => {
    if (!mention || !editor) return undefined;
    const closeOnOutsideClick = (event: MouseEvent) => {
      const { target } = event;
      if (!(target instanceof Element)) return;
      const popup = document.getElementById(`${listId}-popup`);
      if (editor.view.dom.contains(target) || popup?.contains(target)) return;
      mentionRef.current = null;
      setMention(null);
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, [editor, listId, mention]);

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

  const handleSuggestionKeyDown = (event: ReactKeyboardEvent) => {
    if (!mention) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      mentionRef.current = null;
      setMention(null);
      return;
    }
    const options = matchesRef.current;
    if (!options.length) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActiveIndex((current) => (current + step + options.length) % options.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      commitMention(options[Math.min(activeIndexRef.current, options.length - 1)].key);
    }
  };

  return (
    <>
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
        <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
          Type @ to search and insert a field.
        </Typography>
      </FormControl>
      {mention && editor && (
        <AnnouncementFieldSuggestions
          anchor={editor.view.dom}
          listId={listId}
          search={search}
          fields={matches}
          activeIndex={Math.min(activeIndex, Math.max(matches.length - 1, 0))}
          onKeyDown={handleSuggestionKeyDown}
          onSearch={(searchValue) => {
            setSearch(searchValue);
            setActiveIndex(0);
          }}
          onInsert={commitMention}
        />
      )}
    </>
  );
}
