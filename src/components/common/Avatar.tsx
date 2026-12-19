import { Avatar as DiceAvatar, Style } from '@dicebear/core';
import lorelei from '@dicebear/styles/lorelei.json';
import { useMemo } from 'react';
import { getColor, getPastel } from '@/lib/colors';

const style = new Style(lorelei);

export function Avatar({ seed, size = 128, ...props }: { seed: string; size?: number }) {
  const backgroundColor = getPastel(getColor(seed), 4);

  const avatar = useMemo(() => {
    return new DiceAvatar(style, {
      ...props,
      seed: seed === 'd5acc9ce-c82e-5b1d-9494-b3394e52295e' ? `${seed}-2` : seed,
      size,
      backgroundColor: [backgroundColor],
    }).toDataUri();
  }, [seed, size, backgroundColor]);

  return <img src={avatar} alt="Avatar" style={{ borderRadius: '100%', width: size }} />;
}
