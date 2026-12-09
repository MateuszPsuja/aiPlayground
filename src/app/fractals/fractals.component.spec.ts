import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';

import { FractalsComponent } from './fractals.component';

describe('FractalsComponent', () => {
  let component: FractalsComponent;
  let fixture: ComponentFixture<FractalsComponent>;

  beforeEach(async () => {
    spyOn(window, 'Worker').and.callFake(
      function () {
        return {
          onmessage: null,
          postMessage: jasmine.createSpy('postMessage'),
          terminate: jasmine.createSpy('terminate'),
        } as unknown as Worker;
      }
    );

    await TestBed.configureTestingModule({
      imports: [FractalsComponent, RouterTestingModule]
    })
    .compileComponents();

    fixture = TestBed.createComponent(FractalsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
