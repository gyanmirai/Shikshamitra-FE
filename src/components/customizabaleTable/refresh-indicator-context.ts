'use client';

import { createContext } from 'react';

import type { ICustomizableTableProps } from './types';

export const TableRefreshIndicatorContext = createContext<
  ICustomizableTableProps['refreshIndicator']
>(undefined);
