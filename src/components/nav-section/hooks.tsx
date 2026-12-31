import { cloneElement } from 'react';
import { RouterLink } from 'src/routes/components';
import { useSearchParams } from 'src/routes/hooks';
import { financePaths, isFinancePolicyWorkspace } from 'src/constants/finance-menu';

import { preservePathQueryParams } from './path-utils';

import type { NavItemProps } from './types';

// ----------------------------------------------------------------------

export type UseNavItemReturn = {
  subItem: boolean;
  rootItem: boolean;
  subDeepItem: boolean;
  baseProps: Record<string, any>;
  renderIcon: React.ReactNode;
  renderInfo: React.ReactNode;
};

export type UseNavItemProps = {
  path: NavItemProps['path'];
  icon?: NavItemProps['icon'];
  info?: NavItemProps['info'];
  depth?: NavItemProps['depth'];
  render?: NavItemProps['render'];
  hasChild?: NavItemProps['hasChild'];
  externalLink?: NavItemProps['externalLink'];
  enabledRootRedirect?: NavItemProps['enabledRootRedirect'];
  preserveQueryParams?: NavItemProps['preserveQueryParams'];
};

export function useNavItem({
  path,
  icon,
  info,
  depth,
  render,
  hasChild,
  externalLink,
  enabledRootRedirect,
  preserveQueryParams,
}: UseNavItemProps): UseNavItemReturn {
  const searchParams = useSearchParams();
  const rootItem = depth === 1;

  const subItem = !rootItem;

  const subDeepItem = Number(depth) > 2;

  const resolvedPath = externalLink
    ? path
    : preservePathQueryParams(path, preserveQueryParams, searchParams);

  const financePath = path?.replace(/\/+$/, '');
  const hasFinanceLoadingBoundary =
    isFinancePolicyWorkspace(path) ||
    financePath === financePaths.concession ||
    financePath === financePaths.feeRefund ||
    financePath === financePaths.feeCollection ||
    financePath === financePaths.fees.adjustments ||
    financePath === financePaths.invoiceReceipt;

  const linkProps = externalLink
    ? { href: resolvedPath, target: '_blank', rel: 'noopener' }
    : {
        component: RouterLink,
        href: resolvedPath,
        // These workspaces have loading boundaries for Next.js partial prefetching.
        prefetch: !hasFinanceLoadingBoundary && (path === '/finance' || path?.startsWith('/finance/'))
          ? false
          : undefined,
      };

  const baseProps = hasChild && !enabledRootRedirect ? { component: 'div' } : linkProps;

  /**
   * Render @icon
   */
  let renderIcon = null;

  if (icon && render?.navIcon && typeof icon === 'string') {
    renderIcon = render?.navIcon[icon];
  } else {
    renderIcon = icon;
  }

  /**
   * Render @info
   */
  let renderInfo = null;

  if (info && render?.navInfo && Array.isArray(info)) {
    const [key, value] = info;
    const element = render.navInfo(value)[key];

    renderInfo = element ? cloneElement(element) : null;
  } else {
    renderInfo = info;
  }

  return {
    subItem,
    rootItem,
    subDeepItem,
    baseProps,
    renderIcon,
    renderInfo,
  };
}
