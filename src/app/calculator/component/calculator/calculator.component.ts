import { Component } from '@angular/core';

@Component({
  selector: 'app-calculator',
  templateUrl: './calculator.component.html',
  styleUrls: ['./calculator.component.scss']
})
export class CalculatorComponent {
  private currentInput = '';
  private previousInput = '';
  private operator = '';

  clear() {
    this.currentInput = '';
    this.previousInput = '';
    this.operator = '';
    const display = document.getElementById('display') as HTMLDivElement;
display.innerText = '0';
  }

  append(number: string) {
    if (this.currentInput.length < 12) {
      this.currentInput += number;
      const display = document.getElementById('display') as HTMLDivElement;
display.innerText = this.currentInput;
    }
  }

  decimal() {
    if (!this.currentInput.includes('.')) {
      this.append('.');
    }
  }

  operate(op: string) {
    if (this.currentInput === '') return;

    if (this.previousInput !== '') {
      this.calculate();
    }

    this.operator = op;
    this.previousInput = this.currentInput;
    this.currentInput = '';
  }

  calculate() {
    let result = 0;
    const prev = parseFloat(this.previousInput);
    const current = parseFloat(this.currentInput);

    if (isNaN(prev) || isNaN(current)) return;

    switch (this.operator) {
      case '+':
        result = prev + current;
        break;
      case '-':
        result = prev - current;
        break;
      case '*':
        result = prev * current;
        break;
      case '/':
        if (current !== 0) {
          result = prev / current;
        } else {
          alert('Division by zero is not allowed!');
          return;
        }
        break;
      default:
        return;
    }

    this.currentInput = result.toString();
    this.previousInput = '';
    this.operator = '';

    const display = document.getElementById('display') as HTMLDivElement;
display.innerText = this.currentInput;
  }
}
