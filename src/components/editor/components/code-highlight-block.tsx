import type { NodeViewProps } from '@tiptap/core';

import { NodeViewWrapper, NodeViewContent, type ReactNodeViewProps } from '@tiptap/react';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';

import { editorClasses } from '../classes';

type EditorCodeHighlightBlockProps = ReactNodeViewProps & NodeViewProps;

export function CodeHighlightBlock({
  node: {
    attrs: { language: defaultLanguage },
  },
  extension,
  updateAttributes,
}: EditorCodeHighlightBlockProps) {
  return (
    <NodeViewWrapper className={editorClasses.content.codeBlock}>
      <Select
        name="language"
        inputProps={{ 'aria-label': 'Code language' }}
        contentEditable={false}
        value={defaultLanguage ?? 'null'}
        onChange={(event) => updateAttributes({ language: event.target.value })}
        className={editorClasses.content.langSelect}
        size="small"
        variant="standard"
        disableUnderline
        sx={{ '& .MuiSelect-icon': { color: 'inherit' } }}
      >
        <MenuItem value="null">auto</MenuItem>
        {extension.options.lowlight.listLanguages().map((lang: string) => (
          <MenuItem key={lang} value={lang}>
            {lang}
          </MenuItem>
        ))}
      </Select>

      <pre>
        <NodeViewContent />
      </pre>
    </NodeViewWrapper>
  );
}
