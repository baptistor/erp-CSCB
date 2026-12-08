import { hexToHsv, hsvToHex, hueSatToPoint, pointToHueSat } from './color-wheel';

describe('roue de couleurs', () => {
  it('convertit teinte / saturation / luminosité en #rrggbb et inversement', () => {
    expect(hsvToHex({ h: 0, s: 1, v: 1 })).toBe('#ff0000');
    expect(hsvToHex({ h: 120, s: 1, v: 1 })).toBe('#00ff00');
    expect(hsvToHex({ h: 240, s: 0.5, v: 1 })).toBe('#8080ff');
    expect(hsvToHex({ h: 0, s: 0, v: 1 })).toBe('#ffffff');
    const back = hexToHsv('#3a7bd5');
    expect(hsvToHex(back)).toBe('#3a7bd5');
  });

  it('angle depuis le haut, sens horaire ; saturation = distance au centre', () => {
    expect(pointToHueSat(0, -100, 100)).toEqual({ h: 0, s: 1 });
    expect(pointToHueSat(100, 0, 100).h).toBeCloseTo(90);
    expect(pointToHueSat(0, 50, 100)).toEqual({ h: 180, s: 0.5 });
    expect(pointToHueSat(0, 300, 100).s).toBe(1);
    const p = hueSatToPoint(90, 1);
    expect(p.left).toBeCloseTo(100);
    expect(p.top).toBeCloseTo(50);
  });
});
