import { AfterViewChecked, ChangeDetectionStrategy, Component, ElementRef, ViewChild } from '@angular/core';
import { ConfirmService } from './confirm.service';

/** Mostra as perguntas do ConfirmService num <dialog> modal (Esc e clique fora cancelam). */
@Component({
  selector: 'app-confirm-dialog',
  template: `
    <dialog
      #dialog
      class="confirm"
      aria-labelledby="confirm-title"
      (cancel)="$event.preventDefault(); confirm.answer(false)"
      (click)="onBackdrop($event)"
    >
      <ng-container *ngIf="confirm.request$ | async as req">
        <h2 id="confirm-title">{{ req.title }}</h2>
        <p *ngIf="req.message">{{ req.message }}</p>
        <div class="actions">
          <button type="button" class="btn" (click)="confirm.answer(false)">{{ req.cancelText }}</button>
          <button type="button" class="btn" [class.btn-primary]="!req.danger" [class.danger]="req.danger" (click)="confirm.answer(true)">
            {{ req.confirmText }}
          </button>
        </div>
      </ng-container>
    </dialog>
  `,
  styleUrls: ['./confirm-dialog.component.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class ConfirmDialogComponent implements AfterViewChecked {
  @ViewChild('dialog', { static: true }) dialogRef!: ElementRef<HTMLDialogElement>;

  constructor(readonly confirm: ConfirmService) {}

  /** Abre/fecha o <dialog> conforme há pergunta pendente */
  ngAfterViewChecked(): void {
    const dialog = this.dialogRef.nativeElement;
    const open = !!this.confirm.request$.value;
    if (open && !dialog.open) dialog.showModal?.();
    else if (!open && dialog.open) dialog.close();
  }

  /** Clique no fundo escurecido (fora da caixa) cancela */
  onBackdrop(event: MouseEvent): void {
    if (event.target === this.dialogRef.nativeElement) this.confirm.answer(false);
  }
}
