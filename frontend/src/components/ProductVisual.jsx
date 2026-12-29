import { useState } from 'react';
import {
  Coffee,
  Cpu,
  Dumbbell,
  HeartPulse,
  Home,
  Package,
  PawPrint,
  Shirt,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { getDepartmentTheme, parseCategory } from '../utils/formatters';

const ICON_MAP = {
  Coffee,
  Cpu,
  Dumbbell,
  HeartPulse,
  Home,
  Package,
  PawPrint,
  Shirt,
  Sparkles,
  Wrench,
};

export default function ProductVisual({
  imageUrl,
  title,
  category,
  vendor,
  variant = 'card',
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const { iconName, tint, accent } = getDepartmentTheme(category);
  const IconComponent = ICON_MAP[iconName] || Package;
  const { root } = parseCategory(category);

  const showImage = Boolean(imageUrl) && !imgFailed;

  if (showImage) {
    return (
      <div className={`product-visual ${variant}`}>
        <img
          src={imageUrl}
          alt={title}
          className="product-visual-img"
          loading="lazy"
          onError={() => setImgFailed(true)}
        />
      </div>
    );
  }

  return (
    <div
      className={`product-visual product-visual-fallback ${variant}`}
      style={{
        background: `linear-gradient(145deg, ${tint} 0%, #f8fafc 65%, #ffffff 100%)`,
      }}
    >
      <div
        className="fallback-icon-ring"
        style={{ borderColor: `${accent}22`, color: accent }}
      >
        <IconComponent size={variant === 'detail' ? 42 : 30} strokeWidth={1.75} />
      </div>
      <span className="fallback-dept-label">{root}</span>
      {vendor && vendor !== 'Unknown' && (
        <span className="fallback-vendor-stamp">{vendor}</span>
      )}
    </div>
  );
}
