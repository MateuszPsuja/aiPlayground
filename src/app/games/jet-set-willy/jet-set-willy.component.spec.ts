import { ComponentFixture, TestBed } from '@angular/core/testing';

import { JetSetWillyComponent } from './jet-set-willy.component';
import { LIVES } from './game/constants';
import { TOTAL_GLASSES } from './game/rooms';

describe('JetSetWillyComponent', () => {
  let component: JetSetWillyComponent;
  let fixture: ComponentFixture<JetSetWillyComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [JetSetWillyComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(JetSetWillyComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should start on the title screen with a fresh game', () => {
    expect(component.status).toBe('title');
    expect(component.lives).toBe(LIVES);
    expect(component.glasses).toBe(0);
    expect(component.totalGlasses).toBe(TOTAL_GLASSES);
  });

  it('should expose lives array for rendering', () => {
    expect(component.livesArray.length).toBe(LIVES);
  });

  it('should toggle mute via toggleMute', () => {
    const initial = component.muted;
    component.toggleMute();
    expect(component.muted).toBe(!initial);
  });
});
