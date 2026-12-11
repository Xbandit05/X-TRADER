import React, { useEffect, useState } from 'react';
import { Image as ImageIcon, Maximize2, X } from 'lucide-react';
import { getStoredImage } from '../../utils/imageDb.ts';

interface StoredImageProps {
  imageId?: string;
  alt: string;
  className?: string;
  allowZoom?: boolean;
}

export const StoredImage: React.FC<StoredImageProps> = ({
  imageId,
  alt,
  className = 'w-full h-44 object-cover rounded-lg',
  allowZoom = true,
}) => {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    let active = true;
    if (!imageId) {
      setDataUrl(null);
      return;
    }
    getStoredImage(imageId)
      .then((res) => {
        if (active) setDataUrl(res);
      })
      .catch(() => {
        if (active) setDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [imageId]);

  if (!imageId || !dataUrl) {
    return (
      <div className={`flex flex-col items-center justify-center bg-[#0B1120] border border-[#1E293B] text-slate-500 ${className}`}>
        <ImageIcon size={20} className="mb-1 opacity-60" />
        <span className="text-xs">Image unavailable locally</span>
      </div>
    );
  }

  return (
    <>
      <div className="relative group">
        <img
          src={dataUrl}
          alt={alt}
          referrerPolicy="no-referrer"
          className={`${className} border border-[#1E293B] bg-[#090D16]`}
        />
        {allowZoom && (
          <button
            type="button"
            onClick={() => setZoomed(true)}
            className="absolute top-2 right-2 p-1.5 rounded-lg bg-[#090D16]/80 border border-[#1E293B] text-slate-200 opacity-0 group-hover:opacity-100 transition-opacity hover:text-[#38BDF8]"
            title="Expand diagram"
          >
            <Maximize2 size={14} />
          </button>
        )}
      </div>

      {zoomed && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-6"
          onClick={() => setZoomed(false)}
        >
          <button
            type="button"
            onClick={() => setZoomed(false)}
            className="absolute top-5 right-5 p-2 rounded-lg border border-[#1E293B] bg-[#111827] text-slate-200 hover:text-white"
            title="Close preview"
          >
            <X size={18} />
          </button>
          <img
            src={dataUrl}
            alt={alt}
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[88vh] rounded-lg border border-[#1E293B] object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </>
  );
};
