import { Routes } from '@angular/router';
import { HomeComponent } from './home/home.component';
import { ThreeDExperimentComponent } from './three-d-experiment/three-d-experiment.component';
import { FractalsComponent } from './fractals/fractals.component';
import { CalculatorComponent } from './calculator/component/calculator/calculator.component';
import { ReportCalcComponent } from './report-calc/report-calc.component';
import { ExperimentComponent } from './experiment/experiment.component';
import { Real3DComponent } from './real3d/real3d.component';

export const routes: Routes = [
    { path: 'home', component: HomeComponent },
    { path: 'earth', loadComponent: () => import('./earth/earth.component').then(m => m.EarthComponent) },
    { path: 'three-d-experiment', component: ThreeDExperimentComponent },
    { path: 'fractals', component: FractalsComponent },
    { path: '', redirectTo: '/home', pathMatch: 'full' },
    { path: 'calculator', component: CalculatorComponent },
    { path: 'reportCalc', component: ReportCalcComponent },
    { path: 'experiment', component: ExperimentComponent },
    { path: 'real3d', component: Real3DComponent },
    { path: 'text-generator', loadComponent: () => import('./text-generator/text-generator.component').then(m => m.TextGeneratorComponent) },
    { path: 'games/tetris', loadComponent: () => import('./games/tetris/tetris.component').then(m => m.TetrisComponent) },
    { path: 'games/jet-set-willy', loadComponent: () => import('./games/jet-set-willy/jet-set-willy.component').then(m => m.JetSetWillyComponent) }
];
