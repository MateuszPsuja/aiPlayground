import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SnakeComponent } from './snake.component';

describe('SnakeComponent', () => {
  let component: SnakeComponent;
  let fixture: ComponentFixture<SnakeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SnakeComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(SnakeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should start in ready state and not move until Play is pressed', () => {
    expect(component.status).toBe('ready');
    expect(component.score).toBe(0);
    expect(component.length).toBe(3);
    component.tick();
    expect(component.snake[0]).toEqual({ x: 9, z: 7 });
    expect(component.status).toBe('ready');
  });

  it('should start running via startGame', () => {
    component.startGame();
    expect(component.status).toBe('running');
    component.tick();
    expect(component.snake[0]).toEqual({ x: 10, z: 7 });
  });

  it('should not steer while in ready state', () => {
    component.queueDirection('up');
    component.startGame();
    component.tick();
    // Still moving +x: the queued turn was ignored before starting.
    expect(component.snake[0]).toEqual({ x: 10, z: 7 });
  });

  it('should start a new game and steer when pressing w in ready state', () => {
    component.onKeydown(new KeyboardEvent('keydown', { key: 'w' }));
    expect(component.status).toBe('running');
    component.tick();
    expect(component.snake[0]).toEqual({ x: 9, z: 6 });
  });

  it('should start a new game and steer when pressing s after game over', () => {
    component.startGame();
    component.snake = [
      { x: 14, z: 7 },
      { x: 13, z: 7 },
      { x: 12, z: 7 },
    ];
    component.food = { x: 0, z: 0 };
    component.tick();
    expect(component.status).toBe('gameover');
    component.onKeydown(new KeyboardEvent('keydown', { key: 's' }));
    expect(component.status).toBe('running');
    expect(component.score).toBe(0);
    expect(component.length).toBe(3);
    component.tick();
    expect(component.snake[0]).toEqual({ x: 9, z: 8 });
  });

  it('should pause and resume via togglePause', () => {
    component.startGame();
    component.togglePause();
    expect(component.status).toBe('paused');
    component.togglePause();
    expect(component.status).toBe('running');
  });

  it('should reset the game on restart', () => {
    component.startGame();
    component.score = 500;
    component.togglePause();
    component.restart();
    expect(component.status).toBe('running');
    expect(component.score).toBe(0);
    expect(component.length).toBe(3);
  });

  it('should reject a reversal of the current direction', () => {
    component.startGame();
    // Starts moving +x (right).
    component.queueDirection('left');
    component.tick();
    expect(component.snake[0]).toEqual({ x: 10, z: 7 });
  });

  it('should accept a perpendicular turn', () => {
    component.startGame();
    component.queueDirection('up');
    component.tick();
    expect(component.snake[0]).toEqual({ x: 9, z: 6 });
  });

  it('should advance the head one cell in the current direction on tick', () => {
    component.startGame();
    component.tick();
    expect(component.snake[0]).toEqual({ x: 10, z: 7 });
    expect(component.length).toBe(3);
  });

  it('should grow and score when eating food', () => {
    component.startGame();
    component.food = { x: 10, z: 7 };
    component.tick();
    expect(component.score).toBe(10);
    expect(component.length).toBe(4);
    expect(component.snake[0]).toEqual({ x: 10, z: 7 });
  });

  it('should end the game on wall collision', () => {
    component.startGame();
    component.snake = [
      { x: 14, z: 7 },
      { x: 13, z: 7 },
      { x: 12, z: 7 },
    ];
    component.food = { x: 0, z: 0 };
    component.tick();
    expect(component.status).toBe('gameover');
  });

  it('should end the game on self-collision', () => {
    component.startGame();
    component.snake = [
      { x: 5, z: 5 },
      { x: 5, z: 6 },
      { x: 6, z: 6 },
      { x: 6, z: 5 },
      { x: 7, z: 5 },
    ];
    component.food = { x: 0, z: 0 };
    component.tick();
    expect(component.status).toBe('gameover');
  });

  it('should allow moving onto the vacating tail cell', () => {
    component.startGame();
    component.snake = [
      { x: 5, z: 5 },
      { x: 5, z: 6 },
      { x: 6, z: 6 },
      { x: 6, z: 5 },
    ];
    component.food = { x: 0, z: 0 };
    component.tick();
    expect(component.status).toBe('running');
    expect(component.snake[0]).toEqual({ x: 6, z: 5 });
  });

  it('should restart a fresh run from gameover via startGame', () => {
    component.startGame();
    component.snake = [
      { x: 14, z: 7 },
      { x: 13, z: 7 },
      { x: 12, z: 7 },
    ];
    component.food = { x: 0, z: 0 };
    component.tick();
    expect(component.status).toBe('gameover');
    component.startGame();
    expect(component.status).toBe('running');
    expect(component.score).toBe(0);
    expect(component.length).toBe(3);
  });
});
