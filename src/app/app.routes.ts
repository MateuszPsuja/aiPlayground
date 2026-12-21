import { Routes } from '@angular/router';
import { HomeComponent } from './home/home.component';

export const routes: Routes = [
    { path: 'home', component: HomeComponent },
    { path: 'earth', loadComponent: () => import('./earth/earth.component').then(m => m.EarthComponent) },
    { path: 'three-d-experiment', loadComponent: () => import('./three-d-experiment/three-d-experiment.component').then(m => m.ThreeDExperimentComponent) },
    { path: 'fractals', loadComponent: () => import('./fractals/fractals.component').then(m => m.FractalsComponent) },
    { path: '', redirectTo: '/home', pathMatch: 'full' },
    { path: 'calculator', loadComponent: () => import('./calculator/component/calculator/calculator.component').then(m => m.CalculatorComponent) },
    { path: 'reportCalc', loadComponent: () => import('./report-calc/report-calc.component').then(m => m.ReportCalcComponent) },
    { path: 'experiment', loadComponent: () => import('./experiment/experiment.component').then(m => m.ExperimentComponent) },
    { path: 'real3d', loadComponent: () => import('./real3d/real3d.component').then(m => m.Real3DComponent) },
    { path: 'text-generator', loadComponent: () => import('./text-generator/text-generator.component').then(m => m.TextGeneratorComponent) },
    { path: 'games/tetris', loadComponent: () => import('./games/tetris/tetris.component').then(m => m.TetrisComponent) },
    { path: 'games/snake', loadComponent: () => import('./games/snake/snake.component').then(m => m.SnakeComponent) }
];
