import React, { useState } from 'react';
import { Furniture3DThumb } from './furniture3d';

type Props = React.ComponentProps<typeof Furniture3DThumb> & { imageUrl?: string };

/** Photos take precedence; unavailable images gracefully fall back to the saved model. */
export function ProductVisual({ imageUrl, ...props }: Props) {
  const [failedUrl, setFailedUrl] = useState<string>();
  if (!imageUrl || failedUrl === imageUrl) return <Furniture3DThumb {...props} />;
  const size = props.size || 'sm';
  const sizes = { xs: 'h-9 w-9', sm: 'h-12 w-12', md: 'h-16 w-16', lg: 'h-24 w-24', banner: 'h-48 w-full' };
  return <div className={`product-photo ${sizes[size]} ${props.className || ''}`}>
    <img src={imageUrl} alt={props.title || 'Foto do produto'} loading="lazy" onError={() => setFailedUrl(imageUrl)} />
  </div>;
}
