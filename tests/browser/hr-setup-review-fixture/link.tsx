import { forwardRef } from 'react';

export default forwardRef<HTMLAnchorElement, React.ComponentPropsWithoutRef<'a'>>(
  ({ children, ...props }, ref) => (
    <a ref={ref} {...props}>
      {children}
    </a>
  )
);
