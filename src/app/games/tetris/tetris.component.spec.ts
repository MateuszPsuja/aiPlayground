import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TetrisComponent } from './tetris.component';

describe('TetrisComponent', () => {
  let component: TetrisComponent;
  let fixture: ComponentFixture<TetrisComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TetrisComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TetrisComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should start in running state with a fresh game', () => {
    expect(component.status).toBe('running');
    expect(component.score).toBe(0);
    expect(component.lines).toBe(0);
    expect(component.level).toBe(1);
  });

  it('should pause and resume via togglePause', () => {
    component.togglePause();
    expect(component.status).toBe('paused');
    component.togglePause();
    expect(component.status).toBe('running');
  });

  it('should reset the game on restart', () => {
    component.score = 500;
    component.lines = 7;
    component.level = 2;
    component.restart();
    expect(component.status).toBe('running');
    expect(component.score).toBe(0);
    expect(component.lines).toBe(0);
    expect(component.level).toBe(1);
  });

  it('should hard drop the active piece onto the grid', () => {
    component.hardDrop();
    const grid = (component as unknown as { grid: (string | 0)[][] }).grid;
    const locked = grid.flat().filter(cell => cell !== 0).length;
    expect(locked).toBeGreaterThan(0);
  });
});
