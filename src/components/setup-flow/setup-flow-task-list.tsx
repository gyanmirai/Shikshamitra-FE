import type { MouseEvent } from 'react';

import { Iconify } from 'src/components/iconify';
import { List, Tooltip, ButtonBase, Typography } from '@mui/material';

import type { SetupFlowTask } from './types';

const taskStates = {
  complete: { icon: 'mdi:check-circle-outline', color: 'success.dark', label: 'Configured' },
  pending: { icon: 'mdi:circle-outline', color: 'text.secondary', label: 'Needs configuration' },
  deferred: { icon: 'mdi:clock-outline', color: 'warning.dark', label: 'Deferred' },
  unavailable: {
    icon: 'mdi:alert-circle-outline',
    color: 'text.secondary',
    label: 'Check unavailable',
  },
} as const;

export default function SetupFlowTaskList({
  tasks,
  activeTaskKey,
  label,
  disabled,
  onTask,
}: {
  tasks: readonly SetupFlowTask[];
  activeTaskKey?: string | null;
  label: string;
  disabled: boolean;
  onTask: (key: string) => void;
}) {
  return (
    <List
      component="div"
      role="group"
      aria-label={label}
      disablePadding
      sx={{ ml: 3.25, pl: 1.5, borderLeft: 1, borderColor: 'divider', display: 'grid', gap: 0.5 }}
    >
      {tasks.map((task) => {
        const active = activeTaskKey === task.key;
        const state = task.state ? taskStates[task.state] : undefined;
        const status = task.statusLabel ?? state?.label;
        return (
          <ButtonBase
            key={task.key}
            component={task.href ? 'a' : 'button'}
            href={disabled ? undefined : task.href}
            disabled={disabled}
            aria-current={active ? 'page' : undefined}
            aria-label={status ? `${task.title}, ${status}` : task.title}
            onClick={(event: MouseEvent<HTMLElement>) => {
              if (disabled) {
                event.preventDefault();
                return;
              }
              if (
                task.href &&
                (event.button !== 0 ||
                  event.metaKey ||
                  event.ctrlKey ||
                  event.shiftKey ||
                  event.altKey)
              )
                return;
              event.preventDefault();
              onTask(task.key);
            }}
            sx={(theme) => ({
              justifyContent: 'flex-start',
              textAlign: 'left',
              gap: 0.75,
              px: 1,
              py: 0.75,
              minHeight: 40,
              width: '100%',
              border: 1,
              borderColor: active ? 'divider' : 'transparent',
              borderRadius: 1,
              bgcolor: active ? 'background.paper' : 'transparent',
              color: active ? 'primary.dark' : 'text.secondary',
              '&:hover': { bgcolor: active ? 'background.paper' : 'action.hover' },
              '&.Mui-disabled': { color: 'text.disabled' },
              '&.Mui-focusVisible': {
                outline: '2px solid',
                outlineColor: 'primary.main',
                outlineOffset: 2,
              },
              '@media (any-pointer: coarse)': { minHeight: 44 },
              ...theme.applyStyles('dark', { color: active ? 'primary.light' : 'text.secondary' }),
            })}
          >
            {state && (
              <Tooltip title={status} placement="top">
                <Iconify
                  icon={state.icon}
                  width={16}
                  aria-hidden
                  sx={(theme) => ({
                    flexShrink: 0,
                    color: disabled ? 'text.disabled' : state.color,
                    ...theme.applyStyles('dark', {
                      color: disabled
                        ? 'text.disabled'
                        : task.state === 'complete'
                          ? 'success.light'
                          : task.state === 'deferred'
                            ? 'warning.light'
                            : state.color,
                    }),
                  })}
                />
              </Tooltip>
            )}
            <Typography
              variant="body2"
              fontWeight={active ? 700 : 500}
              sx={{ minWidth: 0, overflowWrap: 'anywhere' }}
            >
              {task.title}
            </Typography>
          </ButtonBase>
        );
      })}
    </List>
  );
}
