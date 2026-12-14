# AdaptiveThreeDotsActions: ShikshaMitra UI consistency

Use `AdaptiveThreeDotsActions` for table row actions. It owns the split between direct icon
buttons and an anchored three-dots menu. Follow the [table guide](tables.md) for column layout,
filter types, sticky behavior, and the left-aligned Actions heading. This guide documents the
existing component and the user's visual references; it does not change application code.

## Reference images

Supplied by the user and visually inspected on 16 October 2026. Both show Concession Policy under
Finance / Policies & Rules, light theme, populated table. Routes, viewport dimensions, and scale
are unknown; dimensions below describe image files. Apply the action-count rule below when translating the menu appearance in these references to a current table.

| Reference | Asset | Observed layout |
| --- | --- | --- |
| Direct actions, menu closed | [Closed menu](../assets/adaptive-three-dots-actions-closed.png), 1171 x 633 | Edit and Copy direct, then vertical three dots in the compact rightmost Actions column |
| Overflow menu open | [Open menu](../assets/adaptive-three-dots-actions-open.png), 1157 x 656 | Anchored compact menu; leading icons and left-aligned labels; Audit Trail, Version History, and disabled Archive as the illustrated overflow order |

![Concession Policy table with Edit, Copy, and three dots in each Actions cell](../assets/adaptive-three-dots-actions-closed.png)

![Open action menu showing Audit Trail, Version History, and disabled Archive](../assets/adaptive-three-dots-actions-open.png)

Use these references for icon styling, spacing, and menu treatment. Determine permitted actions and their order from the owning workflow. Use a left-aligned Actions heading.

## Action-count rule

Follow [DESIGN.md](../../../../DESIGN.md#04-table-family) on desktop and mobile. Build the permitted, ordered action list first, then let the shared component split it.

| Available action count | Outside the menu | Inside the menu | Three dots |
| --- | --- | --- | --- |
| 0 | None | None | Hidden; component returns null |
| 1 | First action | None | Hidden |
| 2 | First two actions | None | Hidden |
| 3 | First three actions | None | Hidden |
| 4 or more | First three actions | Every action from the fourth onward, in order | Visible |

- Use the shared default of `directActionLimit={3}` and `collapseOnOverflow={false}`. Leave `mobileDirectActionLimit` unset so the same split applies on mobile.
- Keep the first three actions directly available when a menu is present. Apply the same position-based rule to Delete.
- Order actions by stable product priority: frequent operations first, history/audit and less
  frequent operations later, consequential actions after safe ones. The image's Edit/Copy order
  is specific to that record; do not force Copy onto unrelated tables.
- Remove unauthorized actions before building the list. Keep an authorized but temporarily
  unavailable action disabled only when showing it helps explain a workflow restriction.
  Disabled entries still occupy their configured position; the component does not reorder them.

## Layout, icons, labels, and disabled states

| Concern | Standard / current source behavior |
| --- | --- |
| Column | Actions is rightmost and sticky; its heading is left aligned; no sort/filter controls; exclude it from export |
| Action group | One horizontal, vertically centered row; existing `gap: 1` (8 px); right-align controls within the cell with `sx={{ justifyContent: 'flex-end' }}` |
| Direct controls | Compact 30 x 30 px buttons and 16 px icons on desktop. Provide 44 x 44 px mobile targets and room in the Actions cell. Reuse the shared icon buttons. |
| Overflow trigger | Shared vertical-dots icon after direct actions; same size, tooltip, accessible contextual `moreLabel` |
| Menu | Use the existing `CustomPopover` and dense `MenuList` supplied by the wrapper; paper surface, shadow, radius, spacing, and arrow come from shared theme/components |
| Menu labels | Short verb/task names; left aligned, leading icon on the left, consistent icon/text spacing; preserve existing family capitalization |
| Menu sizing | Shared popover list minimum width 140 px; grow for readable labels without forcing the screenshot's pixel dimensions |
| Menu icons | Existing wrapper uses 16 px icons; choose established `GlobalIcons` entries; decorative icons do not replace text |
| Disabled item | `disabled: true` plus an explanatory `tooltip`; shared neutral disabled icon/text treatment; cannot activate |
| Consequential action | Meaningful label/color and the appropriate feature-owned confirmation; do not use destructive coloring for safe history actions |

Use the shared icon and menu spacing as a whole. Do not add local margins to reproduce a screen
capture or introduce a second popover/menu implementation. Keep all actions visible and operable
at the table's right edge and near the viewport bottom. A menu must not be clipped by sticky
columns or the table scroll container; select the supported placement that fits the actual layout.

Labels also supply accessible names by default. Use the optional item `ariaLabel` when a short
visible label needs more context for assistive technology. For example, show `Delete` and set
`ariaLabel` to `Delete English`. Set `moreLabel` to `More actions for English` when the menu
trigger needs row context.

## Current API and component relationships

Inspected on 16 October 2026. Recheck the source before implementation.

| Component | Relationship / source |
| --- | --- |
| `AdaptiveThreeDotsActions` | Public wrapper: [implementation](../../../../src/components/adaptive-three-dots-actions/index.tsx), [types](../../../../src/components/adaptive-three-dots-actions/types.ts) |
| `ThreeDotsActions` | Internal icon buttons, trigger, popover: [implementation](../../../../src/components/three-dots-actions/index.tsx), [types](../../../../src/components/three-dots-actions/types.ts) |
| `CustomPopover`, `usePopover` | Internal anchor/open/close state: [popover](../../../../src/components/custom-popover/custom-popover.tsx), [hook](../../../../src/components/custom-popover/use-popover.ts), [placement calculation](../../../../src/components/custom-popover/utils.ts) |
| `Iconify`, `GlobalIcons` | [Icon rendering](../../../../src/components/iconify/iconify.tsx), [shared icon names](../../../../src/utils/icons.ts) |
| `CustomTooltip` | Disabled overflow-item explanation: [component](../../../../src/components/custom-tooltip/index.tsx); direct controls use MUI Tooltip |
| `CustomizableTable` | Host Actions column: [table guide](tables.md), [column types](../../../../src/components/customizabaleTable/types.ts) |
| Confirmation / detail / drawer | Feature opens the next workflow: [confirmation guide](confirmations.md), [detail guide](detail-pages.md), [drawer guide](drawers.md) |

| Prop / item field | Actual contract |
| --- | --- |
| `actions` | Required readonly `AdaptiveThreeDotsAction[]`; each item has unique stable `id`, `label`, Iconify `icon`, and `onClick: () => void` |
| Item `ariaLabel` | Optional accessible name for direct or overflow actions. The tooltip and menu text use `label` by default. |
| Item `disabled`, `tooltip`, `color` | Optional availability, explanatory help, semantic icon/menu color; disabled color is neutral |
| `moreLabel` | Trigger tooltip/accessible name and menu accessible name; default is generic `More actions`, so supply record context |
| `directActionLimit` | Supports 0/1/2/3; the standard table uses the default of 3 |
| `collapseOnOverflow` | Defaults false; true moves all actions into overflow above the limit, which is not this reference pattern |
| `mobileDirectActionLimit` | Optional 0/1/2/3 below theme `sm`; omit to inherit the three-direct-action rule |
| `placement` | Supported shared placement string; defaults `left-top`; controls anchor/arrow behavior, not permission/action order |
| `onClickThreeDots`, `onClosePopover` | Optional callbacks for feature integration; do not create a second open-state owner |
| `sx` | Styles the action group; not a public popover-paper/menu-item styling prop |

Do not pass `showEditIcon`, `showDeleteIcon`, or a render callback as `actions` to this wrapper;
those belong to the underlying legacy component. The adaptive wrapper takes an array and selects
direct versus overflow automatically. It does not check permissions, open confirmations, or track
mutation loading for the feature.

## Usage pattern

This is a composition excerpt, not a complete screen. `record`, permission checks, and callbacks
come from the owning feature; callbacks open the existing workflows. The history action here is
illustrative and must only be added when supported.

```tsx
import type { AdaptiveThreeDotsAction } from 'src/components/adaptive-three-dots-actions';
import type { IColumn } from 'src/components/customizabaleTable/types';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { GlobalIcons } from 'src/utils/icons';

// Use the owning feature's real row type and permission/state checks.
type ActionRecord = { id: string; name: string };
function getActionsForRecord(record: ActionRecord): AdaptiveThreeDotsAction[] {
  const actions: AdaptiveThreeDotsAction[] = [];
  if (canEdit) actions.push({
    id: 'edit', label: `Edit ${record.name}`, icon: GlobalIcons.edit,
    onClick: () => onEdit(record),
  });
  if (canCopy) actions.push({
    id: 'copy', label: `Copy ${record.name}`, icon: GlobalIcons.copy,
    onClick: () => onCopy(record),
  });
  if (canViewHistory) actions.push({
    id: 'history', label: 'Version history', icon: GlobalIcons.history,
    onClick: () => onViewHistory(record),
  });
  return actions;
}

const actionsColumn: IColumn = {
  id: 'actions', label: 'Actions', align: 'left',
  isFilter: false, isSort: false, excludeFromExport: true,
  sticky: true, stickyPosition: 'right',
  render: (_value, row) => {
    const record = row as ActionRecord;
    return (
      <AdaptiveThreeDotsActions
        actions={getActionsForRecord(record)}
        moreLabel={`More actions for ${record.name}`}
        sx={{ justifyContent: 'flex-end' }}
      />
    );
  },
};
```

Avoid constructing one record's callbacks and reusing them for every row. A disabled item uses
the same item shape with `disabled: true` and a `tooltip` containing the actual reason. Keep
the handler safe even if record state changes before a click; server enforcement remains final.

## Interaction and verification

- Verify counts 0–4 and a row with more than four actions at desktop and mobile widths. Check order after permission filtering and confirm that the trigger appears only from the fourth action.
- Click an overflow item to confirm that it opens the intended row and workflow. The wrapper closes overflow before calling its handler.
- The underlying component stops action/trigger/popover click propagation. Preserve that behavior
  so row navigation or selection is not triggered accidentally.
- Verify outside click and Escape close the menu, focus returns appropriately, and keyboard users
  can reach the trigger and enabled menu items. Disabled help must be discoverable accessibly;
  a screenshot or hover-only tooltip is not proof of keyboard access.
- Verify menu placement at the right/bottom edges, horizontal table scrolling, narrow widths,
  text zoom, both themes, disabled reasons, and confirmation/mutation locks.
- Check the Actions heading remains left aligned and has no filter icon, sort arrow, or sort click.
- Documentation-only changes need link/image and whitespace checks; UI implementation changes
  also need focused checks and the required in-app browser smoke test.

## Inconsistencies

The supplied images center/right-align the Actions heading; the intended heading is left aligned.
The current wrapper splits actions as requested by default. Keyboard focus restoration, disabled
help accessibility, edge positioning, and both-theme/mobile behavior remain Unverified until
tested in the running application; no runtime changes are claimed by this guide.
