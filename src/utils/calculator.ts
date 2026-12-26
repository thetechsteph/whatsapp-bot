/**
 * A small, SAFE calculator.
 *
 * It parses the maths itself instead of using eval(), so a chat message can
 * never run code on the server. Supports + - * / % ^ and ( ).
 *
 * Grammar (lowest to highest precedence):
 *   expression := term (("+" | "-") term)*
 *   term       := unary (("*" | "/" | "%") unary)*
 *   unary      := ("-" | "+") unary | power
 *   power      := primary ("^" unary)?
 *   primary    := number | "(" expression ")"
 */
export function calculate(input: string): number {
    const source = input.replaceAll('**', '^').replaceAll('×', '*').replaceAll('÷', '/').replaceAll(',', '.').replace(/\s+/g, '');
    if (!source) throw new Error('Nothing to calculate.');
    if (source.length > 100) throw new Error('That expression is too long.');
    if (!/^[0-9+\-*/%^().]+$/.test(source)) throw new Error('Only numbers and + - * / % ^ ( ) are allowed.');

    let position = 0;
    const peek = (): string | undefined => source[position];

    function expression(): number {
        let value = term();
        while (peek() === '+' || peek() === '-') {
            const operator = source[position++];
            const right = term();
            value = operator === '+' ? value + right : value - right;
        }
        return value;
    }

    function term(): number {
        let value = unary();
        while (peek() === '*' || peek() === '/' || peek() === '%') {
            const operator = source[position++];
            const right = unary();
            if ((operator === '/' || operator === '%') && right === 0) throw new Error('Cannot divide by zero.');
            value = operator === '*' ? value * right : operator === '/' ? value / right : value % right;
        }
        return value;
    }

    function unary(): number {
        if (peek() === '-') {
            position++;
            return -unary();
        }
        if (peek() === '+') {
            position++;
            return unary();
        }
        return power();
    }

    function power(): number {
        const base = primary();
        if (peek() === '^') {
            position++;
            return base ** unary();
        }
        return base;
    }

    function primary(): number {
        if (peek() === '(') {
            position++;
            const value = expression();
            if (peek() !== ')') throw new Error('Missing closing bracket.');
            position++;
            return value;
        }

        const match = /^\d*\.?\d+|^\d+\.?/.exec(source.slice(position));
        if (!match) throw new Error('Invalid expression.');
        position += match[0].length;
        return Number(match[0]);
    }

    const result = expression();
    if (position < source.length) throw new Error('Invalid expression.');
    if (!Number.isFinite(result)) throw new Error('The result is too large to show.');
    return Number(result.toPrecision(12)); // trims 0.1+0.2 -> 0.3 style noise
}
