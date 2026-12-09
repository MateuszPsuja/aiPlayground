import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppComponent } from './app.component';

describe('AppComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it(`should have the 'AiPlayground' title`, () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app.title).toEqual('AiPlayground');
  });

  it('should render the logo title', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.logo h1')?.textContent).toContain('AiPlayground');
  });

  it('should define all nav groups with items', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app.navGroups.length).toBeGreaterThan(0);
    app.navGroups.forEach(group => {
      expect(group.id).toBeTruthy();
      expect(group.label).toBeTruthy();
      expect(group.items.length).toBeGreaterThan(0);
    });
  });

  it('should toggle a dropdown group open and closed', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    const groupId = app.navGroups[0].id;

    expect(app.openGroupId).toBeNull();
    app.toggleGroup(groupId);
    expect(app.openGroupId).toBe(groupId);
    app.toggleGroup(groupId);
    expect(app.openGroupId).toBeNull();
  });

  it('should only keep one group open at a time', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    app.toggleGroup(app.navGroups[0].id);
    app.toggleGroup(app.navGroups[1].id);
    expect(app.openGroupId).toBe(app.navGroups[1].id);
  });

  it('should detect the active group from the current url', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    const threeDGroup = app.navGroups.find(g => g.id === 'three-d')!;
    expect(app.isGroupActive(threeDGroup)).toBeFalse();

    // Simulate navigating to a page inside the group
    Object.defineProperty(app['router'], 'url', { value: '/fractals' });
    expect(app.isGroupActive(threeDGroup)).toBeTrue();
  });
});
