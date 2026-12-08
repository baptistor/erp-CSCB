import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { hexToHsv, hsvToHex, hueSatToPoint, pointToHueSat } from '../../shared/color-wheel';
import { textOn } from '../../shared/user-color';

export interface ColorDialogData {
  name: string;
  /** Couleur choisie actuellement (null = automatique). */
  current: string | null;
  /** Couleur automatique, proposée par « Couleur par défaut ». */
  auto: string;
}

/** Résultat : la couleur choisie, ou null pour revenir à la couleur automatique ; undefined = annulé. */
export type ColorDialogResult = { color: string | null };

/** Ma couleur (spec) : roue de couleurs (teinte / saturation) + luminosité, avec aperçu. */
@Component({
  selector: 'app-color-dialog',
  imports: [MatButtonModule, MatDialogModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>Ma couleur</h2>
    <mat-dialog-content>
      <div class="wheel" [style.--dim]="1 - v()" (pointerdown)="start($event)" (pointermove)="move($event)"
           (pointerup)="end($event)" (pointercancel)="end($event)" aria-label="Roue de couleurs" role="slider"
           [attr.aria-valuetext]="hex()">
        <span class="marker" [style.left.%]="marker().left" [style.top.%]="marker().top" [style.background]="hex()"></span>
      </div>
      <label class="light">
        Luminosité
        <input type="range" min="35" max="100" [value]="v() * 100" (input)="v.set(+$any($event.target).value / 100)" />
      </label>
      <div class="preview" [style.background]="hex()" [style.color]="text()">{{ data.name }} · 09:00–12:30</div>
    </mat-dialog-content>
    <mat-dialog-actions>
      <button mat-button type="button" class="reset" (click)="reset()">Couleur par défaut</button>
      <span class="spacer"></span>
      <button mat-button type="button" mat-dialog-close>Annuler</button>
      <button mat-flat-button type="button" (click)="save()">Enregistrer</button>
    </mat-dialog-actions>
  `,
  styles: `
    mat-dialog-content { display: flex; flex-direction: column; align-items: center; gap: 16px; }
    .wheel { position: relative; width: 220px; height: 220px; border-radius: 50%; cursor: crosshair; touch-action: none;
      background: radial-gradient(circle closest-side, #fff, rgba(255, 255, 255, 0)),
        conic-gradient(hsl(0 100% 50%), hsl(60 100% 50%), hsl(120 100% 50%), hsl(180 100% 50%), hsl(240 100% 50%),
          hsl(300 100% 50%), hsl(360 100% 50%)); }
    /* luminosité : voile noir sur toute la roue */
    .wheel::after { content: ''; position: absolute; inset: 0; border-radius: 50%; background: #000; opacity: var(--dim);
      pointer-events: none; }
    .marker { position: absolute; z-index: 1; width: 16px; height: 16px; margin: -10px 0 0 -10px; border-radius: 50%;
      border: 2px solid #fff; box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.5), 0 1px 4px rgba(0, 0, 0, 0.4); pointer-events: none; }
    .light { display: flex; align-items: center; gap: 12px; font: var(--mat-sys-body-medium); }
    .light input { width: 160px; }
    .preview { width: 100%; padding: 8px 12px; border-radius: 6px; font: 600 13px/18px sans-serif; text-align: center; }
    .spacer { flex: 1; }
  `,
})
export class ColorDialog {
  protected readonly data = inject<ColorDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<ColorDialog, ColorDialogResult>);

  private readonly initial = hexToHsv(this.data.current ?? this.data.auto);
  protected readonly h = signal(this.initial.h);
  protected readonly s = signal(this.initial.s);
  // sans couleur choisie, roue bien claire ; sinon on retrouve la luminosité de la couleur choisie
  protected readonly v = signal(this.data.current ? Math.max(0.35, this.initial.v) : 0.85);
  protected readonly hex = computed(() => hsvToHex({ h: this.h(), s: this.s(), v: this.v() }));
  protected readonly text = computed(() => textOn(this.hex()));
  protected readonly marker = computed(() => hueSatToPoint(this.h(), this.s()));
  private dragging = false;

  protected start(event: PointerEvent): void {
    this.dragging = true;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.pick(event);
  }

  protected move(event: PointerEvent): void {
    if (this.dragging) this.pick(event);
  }

  protected end(event: PointerEvent): void {
    this.dragging = false;
    (event.currentTarget as HTMLElement).releasePointerCapture?.(event.pointerId);
  }

  private pick(event: PointerEvent): void {
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const radius = box.width / 2;
    const { h, s } = pointToHueSat(event.clientX - box.left - radius, event.clientY - box.top - radius, radius);
    this.h.set(h);
    this.s.set(s);
  }

  protected reset(): void {
    this.ref.close({ color: null });
  }

  protected save(): void {
    this.ref.close({ color: this.hex() });
  }
}
