import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { HostListener } from '@angular/core';

@Component({
  selector: 'app-calculator',
  templateUrl: './calculator.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./calculator.component.scss']
})
export class CalculatorComponent implements OnInit {
  private currentInput = '';
  private previousInput = '';
  private operator = '';
  
  displayValue = '0';
  hasError = false;

  ngOnInit() {
    this.reset();
  }

  @HostListener('window:keydown', ['$event'])
  handleKeyboardEvent(event: KeyboardEvent) {
    const key = event.key;
    
    switch (key) {
      case '0': case '1': case '2': case '3': case '4':
      case '5': case '6': case '7': case '8': case '9':
        this.append(key);
        break;
      case '.':
        this.decimal();
        break;
      case '+':
        this.operate('+');
        break;
      case '-':
        this.operate('-');
        break;
      case '*':
        this.operate('*');
        break;
      case '/':
        event.preventDefault(); // Prevent browser search in Firefox
        this.operate('/');
        break;
      case 'Enter':
      case '=':
        this.calculate();
        break;
      case 'Escape':
      case 'c':
      case 'C':
        this.clear();
        break;
      case 'Backspace':
        if (this.currentInput.length > 0) {
          this.currentInput = this.currentInput.slice(0, -1);
          this.updateDisplay();
        } else if (this.previousInput !== '') {
          this.operator = '';
          this.previousInput = '';
          this.updateDisplay();
        }
        break;
    }
  }

  clear() {
    this.reset();
  }

  private reset() {
    this.currentInput = '';
    this.previousInput = '';
    this.operator = '';
    this.hasError = false;
    this.updateDisplay('0');
  }

  append(number: string) {
    if (this.currentInput.length < 12) {
      this.currentInput += number;
      this.updateDisplay();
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
    this.updateDisplay(this.previousInput + ' ' + op);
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
          this.hasError = true;
          this.updateDisplay('Error');
          setTimeout(() => {
            this.reset();
          }, 2000);
          return;
        }
        break;
      default:
        return;
    }

    this.currentInput = result.toString();
    this.previousInput = '';
    this.operator = '';
    this.hasError = false;
    this.updateDisplay();
  }

  private updateDisplay(value?: string) {
    if (value !== undefined) {
      this.displayValue = value;
    } else {
      this.displayValue = this.currentInput || '0';
    }
  }
}
