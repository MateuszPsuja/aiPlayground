import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ThreeDExperimentComponent } from './three-d-experiment.component';

describe('ThreeDExperimentComponent', () => {
  let component: ThreeDExperimentComponent;
  let fixture: ComponentFixture<ThreeDExperimentComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ThreeDExperimentComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ThreeDExperimentComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
