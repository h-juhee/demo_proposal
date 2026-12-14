// Shared keyboard handling for clickable "selectable" preview blocks
// (hero, strategy cards, concept cards) so each is reachable and
// activatable via keyboard (Enter/Space), not just mouse hover/click.
export const isActivationKey = (event) => event.key === 'Enter' || event.key === ' ';

export const stopNestedActivationPropagation = (event) => {
  if (isActivationKey(event)) event.stopPropagation();
};

export const selectableA11yProps = (onSelect) => ({
  role: 'button',
  tabIndex: 0,
  onKeyDown: (event) => {
    if (event.target !== event.currentTarget) return;
    if (isActivationKey(event)) {
      event.preventDefault();
      onSelect();
    }
  }
});
