import '@fontsource/cairo/400.css';
import '@fontsource/cairo/600.css';
import '@fontsource/cairo/700.css';
import '@fontsource/cairo/800.css';
import '@fontsource/cairo/900.css';
import '@fontsource/noto-sans-arabic/400.css';
import '@fontsource/noto-sans-arabic/700.css';
import '@fontsource/noto-sans-arabic/900.css';

import { useEffect, useState } from 'react';
import { continueRender, delayRender } from 'remotion';

/**
 * Blocks Remotion frame capture until all bundled Arabic & Latin font faces are ready,
 * preventing fallback-font flashes or missing glyph boxes.
 */
export const useEnsureFontsLoaded = (): boolean => {
  const [handle] = useState(() => delayRender('Waiting for bundled Cairo/Noto Arabic fonts'));
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const wait = async () => {
      try {
        if (typeof document !== 'undefined' && document.fonts) {
          await Promise.all([
            document.fonts.load('700 64px "Cairo"'),
            document.fonts.load('800 64px "Cairo"'),
            document.fonts.load('900 120px "Cairo"'),
            document.fonts.ready,
          ]);
        }
      } finally {
        if (!cancelled) {
          setLoaded(true);
          continueRender(handle);
        }
      }
    };
    void wait();
    return () => {
      cancelled = true;
    };
  }, [handle]);

  return loaded;
};
