import { Component, HostListener, ChangeDetectionStrategy } from '@angular/core';
import { NavigationEnd, Router, RouterModule } from '@angular/router';
import { filter } from 'rxjs/operators';

export interface NavItem {
  path: string;
  label: string;
}

export interface NavGroup {
  id: string;
  label: string;
  /** Inline SVG path data (24x24 viewBox) rendered as a monochrome icon. */
  icon: string;
  items: NavItem[];
}

@Component({
  selector: 'app-root',
  imports: [RouterModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: true
})
export class AppComponent {
  title = 'AiPlayground';
  mobileMenuOpen = false;
  openGroupId: string | null = null;

  readonly navGroups: NavGroup[] = [
    {
      id: 'three-d',
      label: '3D & Visuals',
      icon: 'M12 2.75 20.25 7v10L12 21.25 3.75 17V7L12 2.75Zm0 2.3L5.75 8.2v7.6L12 19l6.25-3.2v-7.6L12 5.05Z',
      items: [
        { path: '/earth', label: 'Earth' },
        { path: '/three-d-experiment', label: '3D Experiment' },
        { path: '/real3d', label: 'Real 3D (Face Tracking)' },
        { path: '/fractals', label: 'Fractals' },
        { path: '/text-generator', label: '3D Text Generator' }
      ]
    },
    {
      id: 'games',
      label: 'Games',
      icon: 'M21.58 16.09l-1.09-7.66C20.21 6.46 18.52 5 16.53 5H7.47C5.48 5 3.79 6.46 3.51 8.43l-1.09 7.66C2.2 17.63 3.39 19 4.94 19c.68 0 1.32-.27 1.8-.75L8.2 17h7.6l1.46 1.25c.48.48 1.12.75 1.8.75 1.55 0 2.74-1.37 2.53-2.91zM11 11H9v2H8v-2H6v-1h2V8h1v2h2v1zm4-1.5a.5.5 0 1 1 0 1 .5.5 0 0 1 0-1zm2 3a.5.5 0 1 1 0 1 .5.5 0 0 1 0-1z',
      items: [
        { path: '/games/tetris', label: 'Tetris' },
        { path: '/games/jet-set-willy', label: 'Jet Set Willy' }
      ]
    },
    {
      id: 'finance',
      label: 'Finance',
      icon: 'M4.75 4.5a.75.75 0 0 1 1.5 0v14.25h13a.75.75 0 0 1 0 1.5H5.5a1.75 1.75 0 0 1-.75-1.75V4.5Zm4.5 3.75a.75.75 0 0 1 1.5 0v6.5a.75.75 0 0 1-1.5 0v-6.5Zm4-3a.75.75 0 0 1 1.5 0v9.5a.75.75 0 0 1-1.5 0v-9.5Z',
      items: [
        { path: '/experiment', label: 'Stocks Experiment' },
        { path: '/reportCalc', label: 'Gold Calculator' }
      ]
    },
    {
      id: 'utilities',
      label: 'Utilities',
      icon: 'M6 2.75A2.25 2.25 0 0 0 3.75 5v14A2.25 2.25 0 0 0 6 21.25h12A2.25 2.25 0 0 0 20.25 19V5A2.25 2.25 0 0 0 18 2.75H6Zm0 1.5h12c.41 0 .75.34.75.75v14a.75.75 0 0 1-.75.75H6a.75.75 0 0 1-.75-.75V5c0-.41.34-.75.75-.75Zm2 2.5a.75.75 0 0 0 0 1.5h8a.75.75 0 0 0 0-1.5H8Zm0 4a.75.75 0 0 0 0 1.5h3.5a.75.75 0 0 0 0-1.5H8Z',
      items: [
        { path: '/calculator', label: 'Calculator' }
      ]
    }
  ];

  constructor(private router: Router) {
    this.router.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .subscribe(() => {
        this.openGroupId = null;
        this.mobileMenuOpen = false;
      });
  }

  toggleMobileMenu() {
    this.mobileMenuOpen = !this.mobileMenuOpen;
  }

  toggleGroup(groupId: string) {
    this.openGroupId = this.openGroupId === groupId ? null : groupId;
  }

  /** Closes every open surface (dropdown + mobile panel). */
  closeMenus() {
    this.openGroupId = null;
    this.mobileMenuOpen = false;
  }

  /** Returns true when the given dropdown should be rendered. */
  isGroupOpen(groupId: string): boolean {
    return this.openGroupId === groupId;
  }

  /** True when any item of `group` matches the current route. */
  isGroupActive(group: NavGroup): boolean {
    const currentUrl = this.router.url.split('?')[0].split('#')[0];
    return group.items.some(item => currentUrl === item.path || currentUrl.startsWith(item.path + '/'));
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    const target = event.target as HTMLElement;
    if (!target.closest('.nav-group') && !target.closest('.mobile-menu-toggle')) {
      this.openGroupId = null;
    }
  }

  @HostListener('document:keydown.escape')
  onEscape() {
    if (this.openGroupId || this.mobileMenuOpen) {
      this.closeMenus();
    }
  }
}
