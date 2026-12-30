import { describe, expect, it } from 'vitest';
import { snapOffset, viewPlan, fillZoom } from '../../src/core/screenScale';

describe('escala da tela', () => {
  it('escala inteira: o navegador amplia sozinho', () => {
    for (const r of [1, 2, 3, 1.0000001]) expect(viewPlan(r, 1280, 720)).toBeNull();
  });

  it('Windows em 125%, 150% e 175%: amplia inteiro e reduz para o tamanho da tela', () => {
    expect(viewPlan(1.5, 1280, 720)).toEqual({ up: 2, width: 1920, height: 1080 });
    expect(viewPlan(1.25, 1280, 720)).toEqual({ up: 2, width: 1600, height: 900 });
    expect(viewPlan(1.75, 1280, 720)).toEqual({ up: 2, width: 2240, height: 1260 });
    expect(viewPlan(2.25, 1280, 720)).toEqual({ up: 3, width: 2880, height: 1620 });
  });

  it('tela menor que o canvas só reduz; escala inválida não faz nada', () => {
    expect(viewPlan(0.5, 1280, 720)).toEqual({ up: 1, width: 640, height: 360 });
    expect(viewPlan(0, 1280, 720)).toBeNull();
    expect(viewPlan(NaN, 1280, 720)).toBeNull();
  });

  it('a posição cai num pixel inteiro da tela', () => {
    expect((213.5 + snapOffset(213.5, 1.5)) * 1.5).toBeCloseTo(Math.round(213.5 * 1.5), 6);
    expect(snapOffset(100, 1)).toBe(0);
  });
});

describe('fillZoom: o jogo ocupa a tela (decisão 336)', () => {
  it('ocupa a janela quando a escala exata deixaria muita sobra', () => {
    expect(fillZoom(950 / 360, 1, 2)).toBeCloseTo(950 / 360);
    expect(fillZoom(3, 1, 2)).toBe(3);
  });
  it('fica na exata quando a sobra é pequena', () => {
    expect(fillZoom(2.04, 1, 2)).toBe(2);
    expect(fillZoom(2.7, 1.5, 2)).toBeCloseTo(4 / 1.5);
  });
  it('nunca passa da janela; menor que o jogo, encolhe', () => {
    for (const dpr of [1, 1.25, 1.5, 2]) for (let f = 0.4; f < 6; f += 0.07) expect(fillZoom(f, dpr, 2)).toBeLessThanOrEqual(f);
    expect(fillZoom(0.8, 1, 2)).toBeCloseTo(0.8);
  });
});
