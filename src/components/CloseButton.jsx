import { forwardRef } from 'react';

const CloseButton = forwardRef(function CloseButton(
  { className = '', size = 'default', label = '닫기', children, ...props },
  ref
) {
  const sizeClass = size === 'compact' ? ' close-button--compact' : '';
  const classes = `close-button${sizeClass}${className ? ` ${className}` : ''}`;

  return (
    <button type="button" className={classes} aria-label={label} ref={ref} {...props}>
      <span aria-hidden="true" className="close-button-mark" />
      {children}
    </button>
  );
});

export default CloseButton;
