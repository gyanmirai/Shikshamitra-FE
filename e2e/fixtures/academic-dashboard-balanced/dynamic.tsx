import type { ComponentType } from 'react';

import { lazy, Suspense } from 'react';

export default function dynamic<Props extends object>(
  loader: () => Promise<ComponentType<Props> | { default: ComponentType<Props> }>,
  options?: { loading?: ComponentType }
) {
  const Component = lazy(async () => {
    const loaded = await loader();
    return typeof loaded === 'object' && loaded !== null && 'default' in loaded
      ? loaded
      : { default: loaded as ComponentType<Props> };
  });
  const Loading = options?.loading;
  return function LazyComponent(props: Props) {
    return (
      <Suspense fallback={Loading ? <Loading /> : null}>
        <Component {...props} />
      </Suspense>
    );
  };
}
