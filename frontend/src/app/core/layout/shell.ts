import { ChangeDetectionStrategy, Component, computed, inject, resource } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { PeopleFilter } from '../../features/planning/people-filter';
import { HolidayCalendarStore } from '../../shared/holiday-calendar';
import { Api } from '../../api/api';
import { getAppConfig } from '../../api/functions';
import { bugReportUrl } from '../../shared/bug-report';
import { BALANCE_ALERT_MESSAGE, balanceAlert, balanceLabel, MyBalanceStore } from '../../shared/my-balance';
import { formatHours } from '../../shared/requests';
import { AuthService } from '../auth/auth.service';

interface NavItem {
  path: string;
  label: string;
  icon: string;
}

const isPlanning = (url: string) => url.split(/[?#]/)[0] === '/planning';

@Component({
  selector: 'app-shell',
  imports: [
    MatButtonModule,
    MatIconModule,
    MatListModule,
    MatSidenavModule,
    MatToolbarModule,
    PeopleFilter,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <mat-toolbar class="topbar">
      <span class="brand">Plannings &amp; congés</span>
      <span class="spacer"></span>
      @if (onPlanning() && balance(); as b) {
        <span class="balance" [class.alert]="b.alert" [title]="balanceTitle()">
          <mat-icon>{{ b.alert ? 'warning' : 'more_time' }}</mat-icon>
          <span>Mon solde d'heures sup : <strong>{{ b.text }}</strong></span>
          @if (b.detail) {
            <span class="available">· {{ b.detail }}</span>
          }
        </span>
      }
      <span class="user">
        {{ auth.displayName() }}
        @if (auth.isAdmin()) {
          <span class="badge">Admin</span>
        }
      </span>
      <button mat-icon-button (click)="auth.logout()" aria-label="Se déconnecter" title="Se déconnecter">
        <mat-icon>logout</mat-icon>
      </button>
    </mat-toolbar>
    <mat-sidenav-container class="container">
      <mat-sidenav mode="side" opened class="sidenav">
        <mat-nav-list>
          @for (item of mainNav; track item.path) {
            <a mat-list-item [routerLink]="item.path" routerLinkActive #rla="routerLinkActive" [activated]="rla.isActive">
              <mat-icon matListItemIcon>{{ item.icon }}</mat-icon>
              <span matListItemTitle>{{ item.label }}</span>
            </a>
          }
          @if (auth.isAdmin()) {
            <h3 matSubheader>Administration</h3>
            @for (item of adminNav; track item.path) {
              <a mat-list-item [routerLink]="item.path" routerLinkActive #rla="routerLinkActive" [activated]="rla.isActive">
                <!-- pastille rouge sur l'icône : calendrier des vacances à valider -->
                <mat-icon matListItemIcon [class.dot]="item.path === '/admin/calendrier' && holidays.warning()"
                          [attr.title]="item.path === '/admin/calendrier' && holidays.warning() ? 'Calendrier des vacances scolaires à valider' : null">{{ item.icon }}</mat-icon>
                <span matListItemTitle>{{ item.label }}</span>
              </a>
            }
          }
        </mat-nav-list>
        @if (onPlanning()) {
          <app-people-filter />
        }
        @if (supportEmail(); as email) {
          <div class="bug">
            <button mat-stroked-button type="button" (click)="reportBug(email)" title="Ouvre un mail vers le support dans votre messagerie">
              <mat-icon>bug_report</mat-icon> Signaler un bug
            </button>
          </div>
        }
      </mat-sidenav>
      <mat-sidenav-content class="content">
        <router-outlet />
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
  styles: `
    :host { display: flex; flex-direction: column; height: 100%; }
    .topbar { background: var(--mat-sys-primary); color: var(--mat-sys-on-primary); }
    .topbar button { color: inherit; }
    .spacer { flex: 1; }
    /* solde centré dans la barre, quelle que soit la largeur du titre et du nom */
    .topbar { position: relative; }
    .balance { position: absolute; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 8px;
      padding: 6px 18px 6px 12px; border-radius: 22px; background: rgba(255, 255, 255, 0.16);
      font: var(--mat-sys-title-medium); font-size: 18px; white-space: nowrap; }
    .balance strong { font-size: 20px; }
    .balance mat-icon { font-size: 24px; width: 24px; height: 24px; }
    .balance .available { opacity: 0.85; }
    /* au-delà de 40 h : il faut impérativement poser des récupérations. Rouge doux, dégradé qui ondule lentement et
       léger halo qui « respire » : visible sans agresser */
    .balance.alert { color: #fff; text-shadow: 0 1px 1px rgba(0, 0, 0, 0.2);
      background: linear-gradient(110deg, #c0392b, #e0675a, #c0392b);
      background-size: 200% 100%;
      animation: alert-flow 8s ease-in-out infinite alternate, alert-breathe 3.5s ease-in-out infinite; }
    @keyframes alert-flow { from { background-position: 0% 50%; } to { background-position: 100% 50%; } }
    @keyframes alert-breathe {
      0%, 100% { box-shadow: 0 0 0 0 rgba(255, 138, 128, 0), 0 1px 3px rgba(0, 0, 0, 0.15); }
      50% { box-shadow: 0 0 0 5px rgba(255, 138, 128, 0.22), 0 1px 3px rgba(0, 0, 0, 0.15); }
    }
    @media (prefers-reduced-motion: reduce) {
      .balance.alert { animation: none; }
    }
    .bug { flex: none; margin-top: auto; padding: 12px 16px; border-top: 1px solid var(--mat-sys-outline-variant); }
    /* rouge sobre : contour et texte rouges, fond rouge très léger */
    .bug button { width: 100%; --mat-button-outlined-label-text-color: #b3261e;
      --mat-button-outlined-outline-color: rgba(179, 38, 30, 0.5); --mat-button-outlined-state-layer-color: #b3261e;
      background: rgba(179, 38, 30, 0.06); }
    .bug button:hover { background: rgba(179, 38, 30, 0.1); }
    .user { font: var(--mat-sys-body-medium); margin-right: 8px; display: flex; align-items: center; gap: 8px; }
    .badge { font: var(--mat-sys-label-small); padding: 2px 8px; border-radius: 8px;
      background: var(--mat-sys-tertiary-container); color: var(--mat-sys-on-tertiary-container); }
    .container { flex: 1; }
    .dot { position: relative; overflow: visible; }
    .dot::after { content: ''; position: absolute; top: -2px; right: -3px; width: 9px; height: 9px; border-radius: 50%;
      background: var(--mat-sys-error); box-shadow: 0 0 0 2px var(--mat-sys-surface); }
    .sidenav { width: 240px; }
    /* le menu garde sa taille ; la liste des adresses défile (verticalement) dans la place restante, bug en bas */
    .sidenav ::ng-deep .mat-drawer-inner-container { display: flex; flex-direction: column; overflow: hidden; }
    mat-nav-list { flex: none; }
    app-people-filter { flex: 0 1 auto; min-height: 0; border-top: 1px solid var(--mat-sys-outline-variant); }
    /* border-box : le padding reste inclus dans la hauteur (100 %) de la zone de contenu, sinon le bas des pages
       dépasse de l'écran et se retrouve coupé */
    .content { padding: 24px; box-sizing: border-box; }
  `,
})
export class Shell {
  protected readonly auth = inject(AuthService);
  protected readonly holidays = inject(HolidayCalendarStore);
  private readonly myBalance = inject(MyBalanceStore);
  private readonly api = inject(Api);
  protected readonly balance = computed(() => {
    const b = this.myBalance.balance();
    return b ? balanceLabel(b) : null;
  });
  protected readonly balanceTitle = computed(() => {
    const b = this.myBalance.balance();
    if (!b) return '';
    const pending = b.balance - b.available;
    return (balanceAlert(b.balance) ? `⚠ ${BALANCE_ALERT_MESSAGE}. ` : '') +
      "Heures sup acceptées, moins les récupérations acceptées, plus les ajustements de l'admin" +
      (pending > 0 ? ` ; ${formatHours(pending)} déjà demandées en récupération (en attente)` : '');
  });

  /** Adresse de support (SUPPORT_EMAIL) ; sans adresse, pas de bouton « Signaler un bug ». */
  private readonly config = resource({ loader: () => this.api.invoke(getAppConfig) });
  protected readonly supportEmail = computed(() => (this.config.hasValue() ? this.config.value().supportEmail : null));

  protected reportBug(email: string): void {
    const user = this.auth.currentUser();
    const url = bugReportUrl(email, {
      page: window.location.href,
      user: user ? `${this.auth.displayName()} <${user.email}>` : 'inconnu',
      date: new Date(),
      browser: navigator.userAgent,
    });
    // mailto dans un nouvel onglet : la messagerie (ex. Gmail) s'y ouvre, l'appli reste affichée
    window.open(url, '_blank');
  }
  private readonly router = inject(Router);

  /** La liste des emplois du temps affichés n'apparaît dans le menu que sur l'écran Planning. */
  protected readonly onPlanning = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map((event) => isPlanning(event.urlAfterRedirects)),
    ),
    { initialValue: isPlanning(this.router.url) },
  );

  protected readonly mainNav: NavItem[] = [
    { path: '/planning', label: 'Planning', icon: 'calendar_month' },
  ];
  protected readonly adminNav: NavItem[] = [
    { path: '/admin/demandes', label: 'Demandes à valider', icon: 'fact_check' },
    { path: '/admin/calendrier', label: 'Calendrier du centre', icon: 'edit_calendar' },
    { path: '/admin/salaries', label: 'Salariés', icon: 'group' },
  ];
}
