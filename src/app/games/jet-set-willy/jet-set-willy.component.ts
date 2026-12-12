import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  ViewChild,
  inject,
} from '@angular/core';
import Phaser from 'phaser';
import { JetSoundService } from './game/sound.service';
import { GameScene, type GameStatus, type GameEvents } from './game/scene/GameScene';
import { LIVES, DESIGN_W, DESIGN_H, SCALE } from './game/constants';
import { TOTAL_GLASSES } from './game/rooms';

@Component({
  selector: 'app-jet-set-willy',
  standalone: true,
  imports: [],
  templateUrl: './jet-set-willy.component.html',
  styleUrl: './jet-set-willy.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class JetSetWillyComponent implements AfterViewInit, OnDestroy {
  @ViewChild('gameContainer') private container!: ElementRef<HTMLDivElement>;

  private readonly sound = inject(JetSoundService);
  private game: Phaser.Game | null = null;
  private scene: GameScene | null = null;

  status: GameStatus = 'running';
  lives = LIVES;
  glasses = 0;
  totalGlasses = TOTAL_GLASSES;
  muted = false;
  roomName = 'Bathroom';

  get livesArray(): number[] {
    return Array.from({ length: LIVES }, (_, i) => i);
  }

  ngAfterViewInit(): void {
    const events: GameEvents = {
      onLivesChanged: lives => {
        this.lives = lives;
      },
      onGlassesChanged: (collected, total) => {
        this.glasses = collected;
        this.totalGlasses = total;
      },
      onStatusChanged: status => {
        this.status = status;
      },
      onRoomChanged: (_roomId, roomName) => {
        this.roomName = roomName;
      },
    };
    this.scene = new GameScene(this.sound, events);
    this.game = new Phaser.Game({
      type: Phaser.CANVAS,
      width: DESIGN_W * SCALE,
      height: DESIGN_H * SCALE,
      parent: this.container.nativeElement,
      scene: [this.scene],
      pixelArt: true,
      backgroundColor: '#000000',
      render: {
        roundPixels: true,
      },
    });
  }

  ngOnDestroy(): void {
    this.game?.destroy(true, false);
    this.game = null;
    this.scene = null;
  }

  togglePause(): void {
    this.sound.unlock();
    this.scene?.togglePause();
  }

  restart(): void {
    this.sound.unlock();
    this.scene?.restart();
  }

  toggleMute(): void {
    this.sound.unlock();
    this.muted = this.sound.toggleMute();
  }

  startTouchControl(action: 'left' | 'right' | 'jump' | 'climbUp' | 'climbDown'): void {
    this.sound.unlock();
    if (action === 'left') this.scene?.setLeft(true);
    else if (action === 'right') this.scene?.setRight(true);
    else if (action === 'jump') this.scene?.pressJump();
    else if (action === 'climbUp') this.scene?.setClimbUp(true);
    else if (action === 'climbDown') this.scene?.setClimbDown(true);
  }

  stopTouchControl(action: 'left' | 'right' | 'jump' | 'climbUp' | 'climbDown'): void {
    if (action === 'left') this.scene?.setLeft(false);
    else if (action === 'right') this.scene?.setRight(false);
    else if (action === 'jump') this.scene?.releaseJump();
    else if (action === 'climbUp') this.scene?.setClimbUp(false);
    else if (action === 'climbDown') this.scene?.setClimbDown(false);
  }

  @HostListener('window:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    const key = event.key;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(key)) {
      event.preventDefault();
    }
    this.sound.unlock();
    switch (key) {
      case 'ArrowLeft':
      case 'a':
      case 'A':
        this.scene?.setLeft(true);
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        this.scene?.setRight(true);
        break;
      case 'ArrowUp':
      case 'w':
      case 'W':
        this.scene?.setClimbUp(true);
        break;
      case 'ArrowDown':
      case 's':
      case 'S':
        this.scene?.setClimbDown(true);
        break;
      case ' ':
        this.scene?.pressJump();
        break;
      case 'p':
      case 'P':
        this.togglePause();
        break;
      case 'm':
      case 'M':
        this.toggleMute();
        break;
      case 'r':
      case 'R':
        this.restart();
        break;
    }
  }

  @HostListener('window:keyup', ['$event'])
  onKeyup(event: KeyboardEvent): void {
    const key = event.key;
    switch (key) {
      case 'ArrowLeft':
      case 'a':
      case 'A':
        this.scene?.setLeft(false);
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        this.scene?.setRight(false);
        break;
      case 'ArrowUp':
      case 'w':
      case 'W':
        this.scene?.setClimbUp(false);
        break;
      case 'ArrowDown':
      case 's':
      case 'S':
        this.scene?.setClimbDown(false);
        break;
      case ' ':
        this.scene?.releaseJump();
        break;
    }
  }
}
