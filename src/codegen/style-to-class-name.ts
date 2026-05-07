import { classesMap } from '../resolver/classes-map';
import { rnPropertyToCSS } from '../resolver/rn-to-css';

// Build reverse index: "cssProperty:cssValue" → className
// Only index single-property classes (utility classes) for clean swaps
const reverseIndex = new Map<string, string>();

for (const [className, styles] of Object.entries(classesMap)) {
  const entries = Object.entries(styles);
  if (entries.length === 1) {
    const [rnProp, rnVal] = entries[0];
    const cssEntries = rnPropertyToCSS(rnProp, rnVal as string | number);
    for (const { cssProp, cssValue } of cssEntries) {
      reverseIndex.set(`${cssProp}:${cssValue}`, className);
    }
  }
}

/**
 * Given a CSS property and value, find the best matching classes.xxx utility class.
 * Returns the class name (without "classes." prefix) or null if no match.
 */
export function findMatchingClass(cssProp: string, cssValue: string): string | null {
  return reverseIndex.get(`${cssProp}:${cssValue}`) || null;
}
