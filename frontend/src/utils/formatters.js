export function formatPrice(price, currency = 'INR') {
  const numeric = Number(price);
  const safeAmount = Number.isFinite(numeric) ? numeric : 0;
  const normalizedCurrency = currency || 'INR';

  try {
    return new Intl.NumberFormat(
      normalizedCurrency === 'INR' ? 'en-IN' : 'en-US',
      {
        style: 'currency',
        currency: normalizedCurrency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }
    ).format(safeAmount);
  } catch {
    return `${normalizedCurrency} ${safeAmount.toFixed(2)}`;
  }
}

export function parseCategory(categoryStr) {
  if (!categoryStr || typeof categoryStr !== 'string') {
    return {
      full: 'Uncategorized',
      root: 'Uncategorized',
      leaf: 'Uncategorized',
      segments: ['Uncategorized'],
    };
  }

  const segments = categoryStr
    .split('>')
    .map((part) => part.trim())
    .filter(Boolean);

  if (segments.length === 0) {
    return {
      full: categoryStr,
      root: categoryStr,
      leaf: categoryStr,
      segments: [categoryStr],
    };
  }

  return {
    full: categoryStr,
    root: segments[0],
    leaf: segments[segments.length - 1],
    segments,
  };
}

export function formatCategoryOptionLabel(categoryStr) {
  const { segments } = parseCategory(categoryStr);
  if (segments.length <= 2) {
    return segments.join(' › ');
  }
  return `${segments[0]} › … › ${segments[segments.length - 1]}`;
}

export function getDepartmentTheme(categoryStr) {
  const root = parseCategory(categoryStr).root.toLowerCase();

  if (root.includes('electronic') || root.includes('camera') || root.includes('software')) {
    return { iconName: 'Cpu', tint: '#eff6ff', accent: '#2563eb' };
  }
  if (root.includes('apparel') || root.includes('clothing') || root.includes('luggage')) {
    return { iconName: 'Shirt', tint: '#f0fdfa', accent: '#0d9488' };
  }
  if (root.includes('home') || root.includes('furniture') || root.includes('garden')) {
    return { iconName: 'Home', tint: '#eff6ff', accent: '#1d4ed8' };
  }
  if (root.includes('animal') || root.includes('pet')) {
    return { iconName: 'PawPrint', tint: '#f0fdfa', accent: '#0f766e' };
  }
  if (root.includes('health') || root.includes('beauty') || root.includes('personal')) {
    return { iconName: 'HeartPulse', tint: '#eff6ff', accent: '#2563eb' };
  }
  if (root.includes('food') || root.includes('beverage') || root.includes('grocery')) {
    return { iconName: 'Coffee', tint: '#f0fdfa', accent: '#0d9488' };
  }
  if (root.includes('sport') || root.includes('fitness')) {
    return { iconName: 'Dumbbell', tint: '#eff6ff', accent: '#1d4ed8' };
  }
  if (root.includes('toy') || root.includes('game') || root.includes('baby')) {
    return { iconName: 'Sparkles', tint: '#f0fdfa', accent: '#0d9488' };
  }
  if (root.includes('vehicle') || root.includes('hardware') || root.includes('business')) {
    return { iconName: 'Wrench', tint: '#f1f5f9', accent: '#334155' };
  }

  return { iconName: 'Package', tint: '#eff6ff', accent: '#2563eb' };
}

export function formatOrderTimestamp(isoString) {
  if (!isoString) return '';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}
